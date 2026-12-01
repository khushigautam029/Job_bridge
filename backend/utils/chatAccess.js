import {
    Application,
    CandidateProfile,
    ChatConversation,
    Company,
    Interview,
    Job,
    RecruiterProfile,
    User,
} from "../models/index.js";

export const getApplicationContext = (applicationId) => Application.findByPk(applicationId, {
    include: [
        {
            model: CandidateProfile,
            as: "candidate",
            include: [{ model: User, as: "user", attributes: ["id", "name"] }],
        },
        {
            model: Job,
            as: "job",
            include: [
                { model: RecruiterProfile, as: "recruiter", include: [{ model: User, as: "user", attributes: ["id", "name"] }] },
                { model: Company, as: "company", attributes: ["id", "name", "logo"] },
            ],
        },
        { model: Interview, as: "interviews", attributes: ["id", "status", "scheduledAt"] },
        { model: ChatConversation, as: "chatConversation" },
    ],
});

export const hasCompletedInterview = (application) =>
    (application.interviews || []).some((interview) => interview.status === "COMPLETED");

export const canRequestChat = (application) => {
    if (!application || ["REJECTED", "WITHDRAWN"].includes(application.status)) return false;
    if (["SHORTLISTED", "INTERVIEW"].includes(application.status)) return true;
    return application.status === "SELECTED" && hasCompletedInterview(application);
};

export const getApplicationParticipants = (application) => ({
    candidateUserId: application?.candidate?.user?.id,
    recruiterUserId: application?.job?.recruiter?.user?.id,
});

export const isConversationParticipant = (userId, participants) =>
    Number(userId) === Number(participants.candidateUserId) ||
    Number(userId) === Number(participants.recruiterUserId);

export const getConversationContext = async (conversationId) => {
    const conversation = await ChatConversation.findByPk(conversationId);
    if (!conversation) return null;
    const application = await getApplicationContext(conversation.applicationId);
    if (!application) return null;
    return { conversation, application, participants: getApplicationParticipants(application) };
};

