import {
    Application,
    CandidateProfile,
    ChatConversation,
    ChatConversationMember,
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

export const isEligibleForJobGroupChat = (application) => {
    const interviews = application?.interviews || [];
    const isShortlisted = application?.status === "SHORTLISTED";
    const hasInterview = interviews.some((interview) =>
        ["SCHEDULED", "RESCHEDULED", "COMPLETED"].includes(interview.status)
    );
    const selectedForInterview = application?.status === "INTERVIEW" && hasInterview;
    const completedAndWaitingForResult = application?.status === "INTERVIEW"
        && interviews.some((interview) => interview.status === "COMPLETED");

    // These are alternative qualifying stages: shortlisted, interview scheduled,
    // or interview completed while the application is still in the interview stage.
    return isShortlisted || selectedForInterview || completedAndWaitingForResult;
};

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
    participants?.userIds
        ? participants.userIds.some((participantId) => Number(userId) === Number(participantId))
        : Number(userId) === Number(participants?.candidateUserId) ||
          Number(userId) === Number(participants?.recruiterUserId);

export const getConversationContext = async (conversationId) => {
    const conversation = await ChatConversation.findByPk(conversationId);
    if (!conversation) return null;
    if (conversation.type === "JOB_GROUP") {
        const job = await Job.findByPk(conversation.jobId, {
            include: [{ model: RecruiterProfile, as: "recruiter", include: [{ model: User, as: "user", attributes: ["id", "name"] }] }],
        });
        if (!job) return null;
        const memberships = await ChatConversationMember.findAll({
            where: { conversationId: conversation.id },
            include: [
                { model: User, as: "user", attributes: ["id", "name"] },
                { model: Application, as: "application", include: [
                    { model: CandidateProfile, as: "candidate", attributes: ["id", "userId"] },
                    { model: Interview, as: "interviews", attributes: ["id", "status", "scheduledAt"] },
                ] },
            ],
        });
        const validMembers = memberships.filter((member) => {
            if (member.role === "RECRUITER") return Number(member.userId) === Number(job.recruiter?.userId);
            return Number(member.application?.jobId) === Number(job.id)
                && Number(member.application?.candidate?.userId) === Number(member.userId)
                && isEligibleForJobGroupChat(member.application);
        });
        const recruiterUserId = Number(job.recruiter?.userId);
        const candidateUserIds = validMembers.filter((member) => member.role === "CANDIDATE").map((member) => Number(member.userId));
        const userIds = [...new Set(validMembers.map((member) => Number(member.userId)))];
        return {
            conversation,
            application: null,
            job,
            members: validMembers,
            participants: { recruiterUserId, candidateUserIds, userIds },
        };
    }
    const application = await getApplicationContext(conversation.applicationId);
    if (!application) return null;
    return { conversation, application, participants: getApplicationParticipants(application) };
};

