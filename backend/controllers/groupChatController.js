import { Op } from "sequelize";
import { getIOIfInitialized } from "../config/socket.js";
import {
    Application, CandidateProfile, ChatConversation, ChatConversationMember,
    Interview, Job, RecruiterProfile, User,
} from "../models/index.js";
import { getConversationContext, isConversationParticipant, isEligibleForJobGroupChat } from "../utils/chatAccess.js";
import { STATUS_CODES } from "../utils/setConstants.js";

const jobIncludes = [{ model: RecruiterProfile, as: "recruiter", attributes: ["id", "userId"] }];

export const getOrCreateJobGroupChat = async (req, res, next) => {
    try {
        if (req.user.role !== "RECRUITER") {
            return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "Only recruiters can manage job group chats" });
        }
        const job = await Job.findByPk(req.params.jobId, { include: jobIncludes });
        if (!job) return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Job not found" });
        if (Number(job.recruiter?.userId) !== Number(req.user.id)) {
            return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "You can only manage group chats for your own jobs" });
        }

        let conversation = await ChatConversation.findOne({ where: { type: "JOB_GROUP", jobId: job.id } });
        let created = false;
        if (!conversation) {
            if (req.method !== "POST") return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Job group chat not found" });
            try {
                conversation = await ChatConversation.create({
                    type: "JOB_GROUP", jobId: job.id, applicationId: null,
                    status: "ACCEPTED", approvedAt: new Date(),
                });
                created = true;
            } catch (error) {
                if (error.name !== "SequelizeUniqueConstraintError") throw error;
                conversation = await ChatConversation.findOne({ where: { type: "JOB_GROUP", jobId: job.id } });
            }
        }
        if (!conversation) throw new Error("Unable to create or load job group chat");

        const applications = await Application.findAll({
            where: { jobId: job.id, status: { [Op.in]: ["SHORTLISTED", "INTERVIEW"] } },
            include: [
                { model: CandidateProfile, as: "candidate", include: [{ model: User, as: "user", attributes: ["id", "name"] }] },
                { model: Interview, as: "interviews", attributes: ["id", "status", "scheduledAt"] },
            ],
        });
        const eligibleApplications = applications.filter(isEligibleForJobGroupChat);
        const eligibleMembers = eligibleApplications
            .filter((application) => application.candidate?.user)
            .map((application) => ({
                conversationId: conversation.id,
                userId: application.candidate.user.id,
                applicationId: application.id,
                role: "CANDIDATE",
            }));
        const eligibleUserIds = eligibleMembers.map((member) => Number(member.userId));

        await ChatConversationMember.destroy({
            where: {
                conversationId: conversation.id,
                role: "CANDIDATE",
                ...(eligibleUserIds.length ? { userId: { [Op.notIn]: eligibleUserIds } } : {}),
            },
        });
        await ChatConversationMember.bulkCreate([
            { conversationId: conversation.id, userId: req.user.id, applicationId: null, role: "RECRUITER" },
            ...eligibleMembers,
        ], { ignoreDuplicates: true });

        const members = await ChatConversationMember.findAll({
            where: { conversationId: conversation.id },
            include: [{ model: User, as: "user", attributes: ["id", "name"] }],
            order: [["role", "ASC"], ["joinedAt", "ASC"]],
        });
        const io = getIOIfInitialized();
        if (created || req.method === "POST") {
            for (const userId of eligibleUserIds) io?.to(`user_${userId}`).emit("chat:group_added", { conversationId: conversation.id, jobId: job.id });
        }

        return res.status(created ? 201 : 200).json({
            success: true,
            conversation,
            job: { id: job.id, title: job.title },
            members: members.map((member) => ({
                userId: member.userId,
                name: member.user?.name || "JobBridge member",
                role: member.role,
                applicationId: member.applicationId,
                joinedAt: member.joinedAt,
            })),
            eligibleCandidateCount: eligibleMembers.length,
        });
    } catch (error) { next(error); }
};

export const listMyJobGroupChats = async (req, res, next) => {
    try {
        const memberships = await ChatConversationMember.findAll({
            where: { userId: req.user.id },
            include: [{ model: ChatConversation, as: "conversation", where: { type: "JOB_GROUP", status: "ACCEPTED" }, include: [{ model: Job, as: "job", attributes: ["id", "title"] }] }],
            order: [[{ model: ChatConversation, as: "conversation" }, "updatedAt", "DESC"]],
        });
        const groups = [];
        for (const membership of memberships) {
            const context = await getConversationContext(membership.conversationId);
            if (!context || !isConversationParticipant(req.user.id, context.participants)) continue;
            groups.push({
                conversation: context.conversation,
                job: { id: context.job.id, title: context.job.title },
                members: context.members.map((member) => ({ userId: member.userId, name: member.user?.name || "JobBridge member", role: member.role })),
            });
        }
        return res.json({ success: true, groups });
    } catch (error) { next(error); }
};
