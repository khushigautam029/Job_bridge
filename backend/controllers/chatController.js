
import { getIO } from "../config/socket.js";
import {
    Application,
    CandidateProfile,
    ChatConversation,
    ChatMessage,
    Job,
    RecruiterProfile,
    User,
} from "../models/index.js";

// Get candidate and recruiter User IDs from an application
const getApplicationParticipants = async (applicationId) => {
    const application = await Application.findByPk(applicationId, {
        include: [
            {
                model: CandidateProfile,
                as: "candidate",
                include: [
                    {
                        model: User,
                        as: "user",
                        attributes: ["id"],
                    },
                ],
            },
            {
                model: Job,
                as: "job",
                include: [
                    {
                        model: RecruiterProfile,
                        as: "recruiter",
                        include: [
                            {
                                model: User,
                                as: "user",
                                attributes: ["id"],
                            },
                        ],
                    },
                ],
            },
        ],
    });

    if (!application) {
        return null;
    }

    return {
        application,
        candidateUserId: application.candidate?.user?.id,
        recruiterUserId: application.job?.recruiter?.user?.id,
    };
};

// Check whether the logged-in user belongs to this conversation
const isConversationParticipant = (conversation, userId, participants) => {
    return (
        Number(userId) === Number(participants.candidateUserId) ||
        Number(userId) === Number(participants.recruiterUserId)
    );
};

// 1. Create conversation (Recruiter only)
export const createConversation = async (req, res, next) => {
    try {
        const { applicationId } = req.body;

        if (!applicationId) {
            return res.status(400).json({
                success: false,
                message: "Application ID is required",
            });
        }

        if (req.user.role !== "RECRUITER") {
            return res.status(403).json({
                success: false,
                message: "Only recruiters can create conversations",
            });
        }

        const participants = await getApplicationParticipants(applicationId);

        if (!participants) {
            return res.status(404).json({
                success: false,
                message: "Application not found",
            });
        }

        if (
            Number(participants.recruiterUserId) !== Number(req.user.id)
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot create a conversation for this application",
            });
        }

        const [conversation, created] =
            await ChatConversation.findOrCreate({
                where: { applicationId },
                defaults: {
                    applicationId,
                    status: "PENDING",
                },
            });

        return res.status(created ? 201 : 200).json({
            success: true,
            message: created
                ? "Chat conversation created successfully"
                : "Chat conversation already exists",
            conversation,
        });

    } catch (error) {
        next(error);
    }
};

// 2. Get conversation by application ID
export const getConversationByApplication = async (req, res, next) => {
    try {
        const { applicationId } = req.params;

        const participants = await getApplicationParticipants(applicationId);

        if (!participants) {
            return res.status(404).json({
                success: false,
                message: "Application not found",
            });
        }

        if (
            !isConversationParticipant(
                null,
                req.user.id,
                participants
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to access this conversation",
            });
        }

        const conversation = await ChatConversation.findOne({
            where: { applicationId },
            include: [
                {
                    model: ChatMessage,
                    as: "messages",
                    include: [
                        {
                            model: User,
                            as: "sender",
                            attributes: ["id", "name"],
                        },
                    ],
                },
            ],
            order: [
                [{ model: ChatMessage, as: "messages" }, "createdAt", "ASC"],
            ],
        });

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Chat conversation not found",
            });
        }

        return res.status(200).json({
            success: true,
            conversation,
        });

    } catch (error) {
        next(error);
    }
};

// 3. Approve, decline, or close a conversation
export const updateConversationStatus = async (req, res, next) => {
    try {
        const { conversationId } = req.params;
        const { status } = req.body;

        const allowedStatuses = ["ACCEPTED", "DECLINED", "CLOSED"];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation status",
            });
        }

        const conversation = await ChatConversation.findByPk(conversationId);

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const participants = await getApplicationParticipants(
            conversation.applicationId
        );

        if (
            !participants ||
            !isConversationParticipant(
                conversation,
                req.user.id,
                participants
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to update this conversation",
            });
        }

        const isRecruiter =
            Number(req.user.id) === Number(participants.recruiterUserId);

        // Only recruiter can approve or decline
        if (
            ["ACCEPTED", "DECLINED"].includes(status) &&
            !isRecruiter
        ) {
            return res.status(403).json({
                success: false,
                message: "Only the recruiter can approve or decline the conversation",
            });
        }

        if (conversation.status !== "PENDING" && status !== "CLOSED") {
            return res.status(400).json({
                success: false,
                message: "This conversation can no longer be approved or declined",
            });
        }

        if (conversation.status === "CLOSED") {
            return res.status(400).json({
                success: false,
                message: "This conversation is already closed",
            });
        }

        conversation.status = status;

        if (status === "ACCEPTED") {
            conversation.approvedAt = new Date();
        }

        await conversation.save();

        return res.status(200).json({
            success: true,
            message: `Conversation ${status.toLowerCase()} successfully`,
            conversation,
        });

    } catch (error) {
        next(error);
    }
};

// 4. Get messages of a conversation
export const getConversationMessages = async (req, res, next) => {
    try {
        const { conversationId } = req.params;

        const conversation = await ChatConversation.findByPk(conversationId);

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const participants = await getApplicationParticipants(
            conversation.applicationId
        );

        if (
            !participants ||
            !isConversationParticipant(
                conversation,
                req.user.id,
                participants
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to access these messages",
            });
        }

        const messages = await ChatMessage.findAll({
            where: { conversationId },
            include: [
                {
                    model: User,
                    as: "sender",
                    attributes: ["id", "name"],
                },
            ],
            order: [["createdAt", "ASC"]],
        });

        return res.status(200).json({
            success: true,
            messages,
        });

    } catch (error) {
        next(error);
    }
};


export const sendMessage = async (req, res, next) => {
    try {
        const { conversationId } = req.params;
        const { message } = req.body;

        // Validate message
        if (!message || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Message cannot be empty",
            });
        }

        // Find conversation
        const conversation = await ChatConversation.findByPk(
            conversationId
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        // Check conversation participants
        const participants = await getApplicationParticipants(
            conversation.applicationId
        );

        if (
            !participants ||
            !isConversationParticipant(
                conversation,
                req.user.id,
                participants
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to send messages in this conversation",
            });
        }

        // Messages are allowed only after recruiter approval
        if (conversation.status !== "ACCEPTED") {
            return res.status(403).json({
                success: false,
                message: "Messaging is available only after the recruiter accepts the conversation",
            });
        }

        // Save message in MySQL
        const newMessage = await ChatMessage.create({
            conversationId: conversation.id,
            senderId: req.user.id,
            message: message.trim(),
        });

        // Fetch sender information
        const savedMessage = await ChatMessage.findByPk(
            newMessage.id,
            {
                include: [
                    {
                        model: User,
                        as: "sender",
                        attributes: ["id", "name"],
                    },
                ],
            }
        );
        
        // Identify the receiver of this message
        const receiverUserId =
            Number(req.user.id) === Number(participants.candidateUserId)
                ? participants.recruiterUserId
                : participants.candidateUserId;

        // Get Socket.IO instance
        const io = getIO();

        // Send the message instantly to the receiver
        io.to(`user_${receiverUserId}`).emit(
            "chat:new_message",
            savedMessage
        );

        return res.status(201).json({
            success: true,
            message: "Message sent successfully",
            chatMessage: savedMessage,
        });

    } catch (error) {
        next(error);
    }
};
