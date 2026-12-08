import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { Op } from "sequelize";
import { getIOIfInitialized } from "../config/socket.js";
import {
    Application,
    CandidateProfile,
    ChatConversation,
    ChatMessage,
    Company,
    Interview,
    Job,
    RecruiterProfile,
    User,
} from "../models/index.js";
import {
    canRequestChat,
    getApplicationContext,
    getApplicationParticipants,
    getConversationContext,
    hasCompletedInterview,
    isConversationParticipant,
} from "../utils/chatAccess.js";
import { chatUploadDirectory, resolveChatAttachmentPath } from "../utils/chatStorage.js";
import { STATUS_CODES } from "../utils/setConstants.js";

const applicationIncludes = ({ recruiterId } = {}) => [
    { model: CandidateProfile, as: "candidate", include: [{ model: User, as: "user", attributes: ["id", "name"] }] },
    { model: Job, as: "job", ...(recruiterId ? { where: { recruiterId }, required: true } : {}), include: [
        { model: RecruiterProfile, as: "recruiter", include: [{ model: User, as: "user", attributes: ["id", "name"] }] },
        { model: Company, as: "company", attributes: ["id", "name", "logo"] },
    ] },
    { model: Interview, as: "interviews", attributes: ["id", "status", "scheduledAt"] },
    { model: ChatConversation, as: "chatConversation" },
];

const buildInboxEntry = async (application, userId) => {
    const conversation = application.chatConversation;
    const participants = getApplicationParticipants(application);
    const recruiter = Number(userId) === Number(participants.recruiterUserId);
    const otherUser = recruiter ? application.candidate?.user : application.job?.recruiter?.user;
    const lastMessage = conversation
        ? await ChatMessage.findOne({ where: { conversationId: conversation.id }, attributes: { exclude: ["attachmentPath"] }, order: [["createdAt", "DESC"]], include: [{ model: User, as: "sender", attributes: ["id", "name"] }] })
        : null;
    const unreadCount = conversation
        ? await ChatMessage.count({ where: { conversationId: conversation.id, senderId: { [Op.ne]: userId }, isRead: false } })
        : 0;

    return {
        application: {
            id: application.id,
            status: application.status,
            interviewCompleted: hasCompletedInterview(application),
            appliedAt: application.appliedAt,
        },
        job: {
            id: application.job?.id,
            title: application.job?.title,
            company: application.job?.company ? {
                id: application.job.company.id,
                name: application.job.company.name,
                logo: application.job.company.logo,
            } : null,
        },
        person: {
            id: otherUser?.id,
            name: otherUser?.name || "JobBridge member",
            profileImage: recruiter ? application.candidate?.profileImage : null,
        },
        conversation: conversation ? {
            id: conversation.id,
            status: conversation.status,
            approvedAt: conversation.approvedAt,
            createdAt: conversation.createdAt,
            unreadCount,
            lastMessage,
        } : null,
    };
};

const findAuthorizedConversation = async (conversationId, userId) => {
    const context = await getConversationContext(conversationId);
    if (!context || !isConversationParticipant(userId, context.participants)) return null;
    return context;
};

export const getInbox = async (req, res, next) => {
    try {
        let applications;
        if (req.user.role === "CANDIDATE") {
            const candidate = await CandidateProfile.findOne({ where: { userId: req.user.id }, attributes: ["id"] });
            if (!candidate) return res.json({ success: true, available: [], conversations: [], requests: [] });
            applications = await Application.findAll({
                where: { candidateId: candidate.id, status: { [Op.in]: ["SHORTLISTED", "INTERVIEW", "SELECTED"] } },
                include: applicationIncludes(),
                order: [["updatedAt", "DESC"]],
            });
            applications = applications.filter((application) => canRequestChat(application));
            const entries = await Promise.all(applications.map((application) => buildInboxEntry(application, req.user.id)));
            return res.json({
                success: true,
                available: entries.filter((entry) => !entry.conversation),
                requests: entries.filter((entry) => entry.conversation && ["PENDING", "DECLINED"].includes(entry.conversation.status)),
                conversations: entries.filter((entry) => entry.conversation?.status === "ACCEPTED"),
            });
        }

        if (req.user.role !== "RECRUITER") {
            return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "Only candidates and recruiters can use messaging" });
        }
        const recruiter = await RecruiterProfile.findOne({ where: { userId: req.user.id }, attributes: ["id"] });
        if (!recruiter) return res.json({ success: true, available: [], conversations: [], requests: [] });
        applications = await Application.findAll({
            where: { status: { [Op.in]: ["SHORTLISTED", "INTERVIEW", "SELECTED"] } },
            include: applicationIncludes({ recruiterId: recruiter.id }),
            order: [["updatedAt", "DESC"]],
        });
        applications = applications.filter((application) => application.chatConversation && canRequestChat(application));
        const entries = await Promise.all(applications.map((application) => buildInboxEntry(application, req.user.id)));
        return res.json({
            success: true,
            available: [],
            requests: entries.filter((entry) => entry.conversation.status === "PENDING"),
            conversations: entries.filter((entry) => entry.conversation.status === "ACCEPTED"),
        });
    } catch (error) {
        next(error);
    }
};

// A chat request always starts with the candidate and remains pending until recruiter approval.
export const createConversation = async (req, res, next) => {
    try {
        const { applicationId } = req.body;
        if (!applicationId) return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Application ID is required" });
        if (req.user.role !== "CANDIDATE") return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "Only candidates can request a chat" });

        const application = await getApplicationContext(applicationId);
        if (!application) return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Application not found" });
        if (Number(application.candidate?.user?.id) !== Number(req.user.id)) {
            return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "You cannot request a chat for this application" });
        }
        if (!canRequestChat(application)) {
            return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "Chat requests are available only for shortlisted candidates or eligible completed interviews" });
        }
        if (application.chatConversation) {
            const status = application.chatConversation.status;
            if (status === "DECLINED") return res.status(STATUS_CODES.CONFLICT).json({ success: false, message: "This chat request was declined" });
            return res.status(STATUS_CODES.OK).json({ success: true, conversation: application.chatConversation });
        }

        const conversation = await ChatConversation.create({ applicationId, status: "PENDING" });
        const participants = getApplicationParticipants(application);

        
        getIOIfInitialized()?.to(`user_${participants.recruiterUserId}`).emit("chat:request", {
            conversationId: conversation.id,
            applicationId: application.id,
            candidateId: req.user.id,
        });
        return res.status(STATUS_CODES.CREATED).json({ success: true, conversation });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(STATUS_CODES.CONFLICT).json({ success: false, message: "A chat request already exists for this application" });
        }
        next(error);
    }
};

export const getConversationByApplication = async (req, res, next) => {
    try {
        const application = await getApplicationContext(req.params.applicationId);
        if (!application) return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Application not found" });
        if (!isConversationParticipant(req.user.id, getApplicationParticipants(application))) {
            return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "You are not allowed to access this conversation" });
        }
        if (!application.chatConversation) return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Chat conversation not found" });
        return res.json({ success: true, conversation: application.chatConversation });
    } catch (error) { next(error); }
};

export const updateConversationStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        if (!["ACCEPTED", "DECLINED"].includes(status)) return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Invalid conversation status" });
        const context = await findAuthorizedConversation(req.params.conversationId, req.user.id);
        if (!context) return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "You are not allowed to update this conversation" });
        if (context.conversation.type === "JOB_GROUP") return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Job group chat status cannot be changed here" });
        if (Number(req.user.id) !== Number(context.participants.recruiterUserId)) {
            return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "Only the recruiter can approve or decline chat requests" });
        }
        if (context.conversation.status !== "PENDING") return res.status(STATUS_CODES.CONFLICT).json({ success: false, message: "This request has already been reviewed" });
        if (!canRequestChat(context.application)) return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "This application is no longer eligible for chat" });
        context.conversation.status = status;
        if (status === "ACCEPTED") context.conversation.approvedAt = new Date();
        await context.conversation.save();
        const candidateUserId = context.participants.candidateUserId;


        getIOIfInitialized()?.to(`user_${candidateUserId}`).emit("chat:status", {
            conversationId: context.conversation.id,
            applicationId: context.application.id,
            status: context.conversation.status,
            approvedAt: context.conversation.approvedAt,
        });
        return res.json({ success: true, conversation: context.conversation });
    } catch (error) { next(error); }
};

export const getConversationMessages = async (req, res, next) => {
    try {
        const context = await findAuthorizedConversation(req.params.conversationId, req.user.id);
        if (!context) return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "You are not allowed to access these messages" });
        const messages = await ChatMessage.findAll({
            where: { conversationId: context.conversation.id },
            attributes: { exclude: ["attachmentPath"] },
            include: [{ model: User, as: "sender", attributes: ["id", "name"] }],
            order: [["createdAt", "ASC"]],
        });
        return res.json({ success: true, messages, conversation: context.conversation });
    } catch (error) { next(error); }
};

export const sendMessage = async (req, res, next) => {
    try {
        const message = typeof req.body.message === "string" ? req.body.message.trim() : "";
        if (!message && !req.file) return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Write a message or attach a file" });
        if (message.length > 5000) return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Messages must be 5,000 characters or fewer" });
        const context = await findAuthorizedConversation(req.params.conversationId, req.user.id);
        if (!context) return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "You are not allowed to send messages in this conversation" });
        if (context.conversation.status !== "ACCEPTED") return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "Messaging is available only after recruiter approval" });
        if (context.application && ["REJECTED", "WITHDRAWN"].includes(context.application.status)) return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "Messaging is unavailable for this application" });

        let storedAttachmentName = null;
        if (req.file) {
            const extension = path.extname(req.file.originalname).toLowerCase();
            const safeExtension = /^\.[a-z0-9]{1,12}$/.test(extension) ? extension : "";
            storedAttachmentName = `${randomUUID()}${safeExtension}`;
            await mkdir(chatUploadDirectory, { recursive: true });
            await writeFile(resolveChatAttachmentPath(storedAttachmentName), req.file.buffer, { flag: "wx" });
        }

        let created;
        try {
            created = await ChatMessage.create({
                conversationId: context.conversation.id,
                senderId: req.user.id,
                message: message || null,
                attachmentPath: storedAttachmentName,
                attachmentName: req.file?.originalname?.replace(/[\r\n]/g, " ").slice(0, 255) || null,
                attachmentMimeType: req.file?.mimetype?.slice(0, 150) || null,
                attachmentSize: req.file?.size || null,
            });
        } catch (error) {
            if (storedAttachmentName) await unlink(resolveChatAttachmentPath(storedAttachmentName)).catch(() => {});
            throw error;
        }
        const chatMessage = await ChatMessage.findByPk(created.id, { attributes: { exclude: ["attachmentPath"] }, include: [{ model: User, as: "sender", attributes: ["id", "name"] }] });
        const io = getIOIfInitialized();
        if (context.conversation.type === "JOB_GROUP") {
            for (const userId of context.participants.userIds) {
                if (Number(userId) !== Number(req.user.id)) io?.to(`user_${userId}`).emit("chat:new_message", chatMessage);
            }
        } else {
            const receiverUserId = Number(req.user.id) === Number(context.participants.candidateUserId)
                ? context.participants.recruiterUserId : context.participants.candidateUserId;
            io?.to(`user_${receiverUserId}`).emit("chat:new_message", chatMessage);
        }
        return res.status(STATUS_CODES.CREATED).json({ success: true, chatMessage });
    } catch (error) { next(error); }
};

export const downloadChatAttachment = async (req, res, next) => {
    try {
        const message = await ChatMessage.findByPk(req.params.messageId);
        if (!message || !message.attachmentPath) {
            return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Attachment not found" });
        }
        const context = await findAuthorizedConversation(message.conversationId, req.user.id);
        if (!context) return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "You are not allowed to access this attachment" });
        const attachmentPath = resolveChatAttachmentPath(message.attachmentPath);
        if (!attachmentPath) return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Attachment not found" });
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("X-Content-Type-Options", "nosniff");
        const downloadName = path.basename((message.attachmentName || "chat-attachment").replace(/\\/g, "/")).replace(/[\r\n"]/g, "_");
        res.download(attachmentPath, downloadName, (error) => {
            if (error && !res.headersSent) next(error);
        });
    } catch (error) { next(error); }
};

export const markConversationRead = async (req, res, next) => {
    try {
        const context = await findAuthorizedConversation(req.params.conversationId, req.user.id);
        if (!context) return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "You are not allowed to access these messages" });
        if (context.conversation.status !== "ACCEPTED") return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "This conversation is not active" });
        const readAt = new Date();
        const [updatedCount] = await ChatMessage.update(
            { isRead: true, readAt },
            { where: { conversationId: context.conversation.id, senderId: { [Op.ne]: req.user.id }, isRead: false } },
        );
        if (updatedCount) {
            const io = getIOIfInitialized();
            const receipt = {
                conversationId: context.conversation.id,
                readerId: req.user.id,
                readAt,
            };
            if (context.conversation.type !== "JOB_GROUP") {
                io?.to(`conversation_${context.conversation.id}`).emit("chat:read_receipt", receipt);
            }
            if (context.conversation.type === "JOB_GROUP") {
                for (const userId of context.participants.userIds) {
                    if (Number(userId) !== Number(req.user.id)) io?.to(`user_${userId}`).emit("chat:read_receipt", receipt);
                }
            } else {
                const senderUserId = Number(req.user.id) === Number(context.participants.candidateUserId)
                    ? context.participants.recruiterUserId : context.participants.candidateUserId;
                io?.to(`user_${senderUserId}`).emit("chat:read_receipt", receipt);
            }
        }
        return res.json({ success: true, readAt, updatedCount });
    } catch (error) { next(error); }
};
