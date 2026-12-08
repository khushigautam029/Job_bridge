import AiConversation from "./AiConversation.js";
import AiMessage from "./AiMessage.js";
import Application from "./Application.js";
import ApplicationPassPlan from "./ApplicationPassPlan.js";
import ApplicationStatusHistory from "./ApplicationStatusHistory.js";
import AtsAnalysis from "./AtsAnalysis.js";
import CandidateEducation from "./CandidateEducation.js";
import CandidateExperience from "./CandidateExperience.js";
import CandidatePlan from "./CandidatePlan.js";
import CandidateProfile from "./CandidateProfile.js";
import CandidateProject from "./CandidateProject.js";
import CandidateSkill from "./CandidateSkill.js";
import ChatConversation from "./ChatConversation.js";
import ChatConversationMember from "./ChatConversationMember.js";
import ChatMessage from "./ChatMessage.js";
import Company from "./Company.js";
import Interview from "./Interview.js";
import Job from "./Job.js";
import JobCategory from "./JobCategory.js";
import JobSkill from "./JobSkill.js";
import MockInterview from "./MockInterview.js";
import MockInterviewQuestion from "./MockInterviewQuestion.js";
import MockInterviewReport from "./MockInterviewReport.js";
import Notification from "./Notification.js";
import Payment from "./Payment.js";
import RecruiterProfile from "./RecruiterProfile.js";
import SavedJob from "./SavedJob.js";
import Short from "./Short.js";
import ShortComment from "./ShortComment.js";
import ShortCommentLike from "./ShortCommentLike.js";
import ShortLike from "./ShortLike.js";
import Skill from "./Skill.js";
import User from "./User.js";
import UserPreference from "./UserPreference.js";

// User Profile
User.hasOne(CandidateProfile, {
    foreignKey: "userId",
    as: "candidateProfile",
    onDelete: "CASCADE",
});

CandidateProfile.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});

User.hasOne(RecruiterProfile, {
    foreignKey: "userId",
    as: "recruiterProfile",
    onDelete: "CASCADE",
});

User.hasOne(UserPreference, {
    foreignKey: "userId",
    as: "preferences",
    onDelete: "CASCADE",
});

UserPreference.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});

RecruiterProfile.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});


// COMPANY RELATIONSHIPS
Company.hasMany(RecruiterProfile, {
    foreignKey: "companyId",
    as: "recruiters",
});

RecruiterProfile.belongsTo(Company, {
    foreignKey: "companyId",
    as: "company",
});


// JOB CATEGORY RELATIONSHIPS
JobCategory.hasMany(Job, {
    foreignKey: "categoryId",
    as: "jobs",
});

Job.belongsTo(JobCategory, {
    foreignKey: "categoryId",
    as: "category",
});


// RECRUITER → JOB
RecruiterProfile.hasMany(Job, {
    foreignKey: "recruiterId",
    as: "jobs",
});

Job.belongsTo(RecruiterProfile, {
    foreignKey: "recruiterId",
    as: "recruiter",
});


// COMPANY → JOB
Company.hasMany(Job, {
    foreignKey: "companyId",
    as: "jobs",
});

Job.belongsTo(Company, {
    foreignKey: "companyId",
    as: "company",
});


// CANDIDATE ↔ SKILL
CandidateProfile.belongsToMany(Skill, {
    through: CandidateSkill,
    foreignKey: "candidateId",
    otherKey: "skillId",
    as: "skills",
});

Skill.belongsToMany(CandidateProfile, {
    through: CandidateSkill,
    foreignKey: "skillId",
    otherKey: "candidateId",
    as: "candidates",
});


// JOB ↔ SKILL
Job.belongsToMany(Skill, {
    through: JobSkill,
    foreignKey: "jobId",
    otherKey: "skillId",
    as: "skills",
});

Skill.belongsToMany(Job, {
    through: JobSkill,
    foreignKey: "skillId",
    otherKey: "jobId",
    as: "jobs",
});


// CANDIDATE → APPLICATION
CandidateProfile.hasMany(Application, {
    foreignKey: "candidateId",
    as: "applications",
});

Application.belongsTo(CandidateProfile, {
    foreignKey: "candidateId",
    as: "candidate",
});


// JOB → APPLICATION
Job.hasMany(Application, {
    foreignKey: "jobId",
    as: "applications",
});

Application.belongsTo(Job, {
    foreignKey: "jobId",
    as: "job",
});


// APPLICATION → STATUS HISTORY
Application.hasMany(ApplicationStatusHistory, {
    foreignKey: "applicationId",
    as: "statusHistory",
    onDelete: "CASCADE",
});

ApplicationStatusHistory.belongsTo(Application, {
    foreignKey: "applicationId",
    as: "application",
});


// USER → STATUS HISTORY
User.hasMany(ApplicationStatusHistory, {
    foreignKey: "changedBy",
    as: "changedApplicationStatuses",
});

ApplicationStatusHistory.belongsTo(User, {
    foreignKey: "changedBy",
    as: "changedByUser",
});


// CANDIDATE → SAVED JOBS
CandidateProfile.hasMany(SavedJob, {
    foreignKey: "candidateId",
    as: "savedJobs",
    onDelete: "CASCADE",
});

SavedJob.belongsTo(CandidateProfile, {
    foreignKey: "candidateId",
    as: "candidate",
});


// JOB → SAVED JOBS
Job.hasMany(SavedJob, {
    foreignKey: "jobId",
    as: "savedBy",
    onDelete: "CASCADE",
});

SavedJob.belongsTo(Job, {
    foreignKey: "jobId",
    as: "job",
});


// APPLICATION → INTERVIEW
Application.hasMany(Interview, {
    foreignKey: "applicationId",
    as: "interviews",
    onDelete: "CASCADE",
});

Interview.belongsTo(Application, {
    foreignKey: "applicationId",
    as: "application",
});


// USER → INTERVIEW
User.hasMany(Interview, {
    foreignKey: "scheduledBy",
    as: "scheduledInterviews",
});

Interview.belongsTo(User, {
    foreignKey: "scheduledBy",
    as: "scheduler",
});


// USER → NOTIFICATIONS
User.hasMany(Notification, {
    foreignKey: "userId",
    as: "notifications",
    onDelete: "CASCADE",
});

Notification.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});

CandidateProfile.hasMany(
    CandidateEducation,
    {
        foreignKey: "candidateId",
        as: "educations",
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
    }
);

CandidateEducation.belongsTo(
    CandidateProfile,
    {
        foreignKey: "candidateId",
        as: "candidate",
    }
);

CandidateProfile.hasMany(
    CandidateExperience,
    {
        foreignKey: "candidateId",
        as: "experiences",
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
    }
);

CandidateExperience.belongsTo(
    CandidateProfile,
    {
        foreignKey: "candidateId",
        as: "candidate",
    }
);

CandidateProfile.hasMany(
    CandidateProject,
    {
        foreignKey: "candidateId",
        as: "projects",
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
    }
);

CandidateProject.belongsTo(
    CandidateProfile,
    {
        foreignKey: "candidateId",
        as: "candidate",
    }
);

// APPLICATION → ATS ANALYSIS
Application.hasOne(AtsAnalysis, {
    foreignKey: "applicationId",
    as: "atsAnalysis",
    onDelete: "CASCADE",
});

AtsAnalysis.belongsTo(Application, {
    foreignKey: "applicationId",
    as: "application",
});

// USER → AI CONVERSATION
User.hasOne(AiConversation, {
    foreignKey: "userId",
    as: "aiConversation",
    onDelete: "CASCADE",
});

AiConversation.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});

// AI CONVERSATION → AI MESSAGES
AiConversation.hasMany(AiMessage, {
    foreignKey: "conversationId",
    as: "messages",
    onDelete: "CASCADE",
});

AiMessage.belongsTo(AiConversation, {
    foreignKey: "conversationId",
    as: "conversation",
});

// CANDIDATE PROFILE → MOCK INTERVIEWS
CandidateProfile.hasMany(MockInterview, {
    foreignKey: "candidateId",
    as: "mockInterviews",
    onDelete: "CASCADE",
});

MockInterview.belongsTo(CandidateProfile, {
    foreignKey: "candidateId",
    as: "candidate",
});

// JOB → MOCK INTERVIEWS
Job.hasMany(MockInterview, {
    foreignKey: "jobId",
    as: "mockInterviews",
    onDelete: "SET NULL",
});

MockInterview.belongsTo(Job, {
    foreignKey: "jobId",
    as: "job",
});

// MOCK INTERVIEW → QUESTIONS
MockInterview.hasMany(MockInterviewQuestion, {
    foreignKey: "mockInterviewId",
    as: "questions",
    onDelete: "CASCADE",
});

MockInterviewQuestion.belongsTo(MockInterview, {
    foreignKey: "mockInterviewId",
    as: "mockInterview",
});

// MOCK INTERVIEW → REPORT
MockInterview.hasOne(MockInterviewReport, {
    foreignKey: "mockInterviewId",
    as: "report",
    onDelete: "CASCADE",
});

MockInterviewReport.belongsTo(MockInterview, {
    foreignKey: "mockInterviewId",
    as: "mockInterview",
});

// APPLICATION PASS PLAN → PAYMENTS
ApplicationPassPlan.hasMany(Payment, {
    foreignKey: "planId",
    as: "payments",
});

Payment.belongsTo(ApplicationPassPlan, {
    foreignKey: "planId",
    as: "plan",
});

// USER → PAYMENTS
User.hasMany(Payment, {
    foreignKey: "userId",
    as: "payments",
    onDelete: "RESTRICT",
});

Payment.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});

// USER → CANDIDATE PLANS
User.hasMany(CandidatePlan, {
    foreignKey: "userId",
    as: "candidatePlans",
    onDelete: "CASCADE",
});

CandidatePlan.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});

// APPLICATION PASS PLAN → CANDIDATE PLANS
ApplicationPassPlan.hasMany(CandidatePlan, {
    foreignKey: "planId",
    as: "candidatePlans",
});

CandidatePlan.belongsTo(ApplicationPassPlan, {
    foreignKey: "planId",
    as: "plan",
});

// PAYMENT → CANDIDATE PLAN
Payment.hasOne(CandidatePlan, {
    foreignKey: "paymentId",
    as: "candidatePlan",
});

CandidatePlan.belongsTo(Payment, {
    foreignKey: "paymentId",
    as: "payment",
});

CandidatePlan.hasMany(Application, {
    foreignKey: "candidatePlanId",
    as: "applications",
});

Application.belongsTo(CandidatePlan, {
    foreignKey: "candidatePlanId",
    as: "candidatePlan",
});

// Chat Conversation Associations

Application.hasOne(ChatConversation, {
    foreignKey: "applicationId",
    as: "chatConversation",
    onDelete: "CASCADE",
});

ChatConversation.belongsTo(Application, {
    foreignKey: "applicationId",
    as: "application",
});

Job.hasOne(ChatConversation, { foreignKey: "jobId", as: "groupChat", onDelete: "CASCADE" });
ChatConversation.belongsTo(Job, { foreignKey: "jobId", as: "job" });

ChatConversation.hasMany(ChatConversationMember, {
    foreignKey: "conversationId", as: "members", onDelete: "CASCADE",
});
ChatConversationMember.belongsTo(ChatConversation, { foreignKey: "conversationId", as: "conversation" });
User.hasMany(ChatConversationMember, { foreignKey: "userId", as: "chatMemberships", onDelete: "CASCADE" });
ChatConversationMember.belongsTo(User, { foreignKey: "userId", as: "user" });
Application.hasMany(ChatConversationMember, { foreignKey: "applicationId", as: "groupChatMemberships", onDelete: "SET NULL" });
ChatConversationMember.belongsTo(Application, { foreignKey: "applicationId", as: "application" });

ChatConversation.hasMany(ChatMessage, {
    foreignKey: "conversationId",
    as: "messages",
    onDelete: "CASCADE",
});

ChatMessage.belongsTo(ChatConversation, {
    foreignKey: "conversationId",
    as: "conversation",
});

// Chat Message User Associations

User.hasMany(ChatMessage, {
    foreignKey: "senderId",
    as: "sentChatMessages",
});

ChatMessage.belongsTo(User, {
    foreignKey: "senderId",
    as: "sender",
});


// RECRUITER → SHORTS
RecruiterProfile.hasMany(Short, {
    foreignKey: "recruiterId",
    as: "shorts",
    onDelete: "CASCADE",
});

Short.belongsTo(RecruiterProfile, {
    foreignKey: "recruiterId",
    as: "recruiter",
});

// JOB → SHORTS
Job.hasMany(Short, {
    foreignKey: "jobId",
    as: "shorts",
    onDelete: "SET NULL",
});

Short.belongsTo(Job, {
    foreignKey: "jobId",
    as: "job",
});

// Short and ShortLike associations
Short.hasMany(ShortLike, {
    foreignKey: "shortId",
    as: "likes",
    onDelete: "CASCADE",
});

ShortLike.belongsTo(Short, {
    foreignKey: "shortId",
    as: "short",
});

// CandidateProfile and ShortLike associations
CandidateProfile.hasMany(ShortLike, {
    foreignKey: "candidateId",
    as: "shortLikes",
    onDelete: "CASCADE",
});

ShortLike.belongsTo(CandidateProfile, {
    foreignKey: "candidateId",
    as: "candidate",
});

// Short and ShortComment associations
Short.hasMany(ShortComment, {
    foreignKey: "shortId",
    as: "comments",
    onDelete: "CASCADE",
});

ShortComment.belongsTo(Short, {
    foreignKey: "shortId",
    as: "short",
});

// CandidateProfile and ShortComment associations
CandidateProfile.hasMany(ShortComment, {
    foreignKey: "candidateId",
    as: "shortComments",
    onDelete: "CASCADE",
});

ShortComment.belongsTo(CandidateProfile, {
    foreignKey: "candidateId",
    as: "candidate",
});

// Recruiter and threaded-reply associations for Shorts comments
RecruiterProfile.hasMany(ShortComment, {
    foreignKey: "recruiterId",
    as: "recruiterShortComments",
    onDelete: "CASCADE",
});

ShortComment.belongsTo(RecruiterProfile, {
    foreignKey: "recruiterId",
    as: "recruiter",
});

ShortComment.hasMany(ShortComment, {
    foreignKey: "parentCommentId",
    as: "replies",
    onDelete: "CASCADE",
});

ShortComment.belongsTo(ShortComment, {
    foreignKey: "parentCommentId",
    as: "parentComment",
});

ShortComment.belongsTo(ShortComment, {
    foreignKey: "threadRootId",
    as: "threadRoot",
});

ShortComment.hasMany(ShortCommentLike, {
    foreignKey: "commentId",
    as: "commentLikes",
    onDelete: "CASCADE",
});

ShortCommentLike.belongsTo(ShortComment, {
    foreignKey: "commentId",
    as: "comment",
});

CandidateProfile.hasMany(ShortCommentLike, {
    foreignKey: "candidateId",
    as: "shortCommentLikes",
    onDelete: "CASCADE",
});

ShortCommentLike.belongsTo(CandidateProfile, {
    foreignKey: "candidateId",
    as: "candidate",
});

RecruiterProfile.hasMany(ShortCommentLike, {
    foreignKey: "recruiterId",
    as: "recruiterShortCommentLikes",
    onDelete: "CASCADE",
});

ShortCommentLike.belongsTo(RecruiterProfile, {
    foreignKey: "recruiterId",
    as: "recruiter",
});

export {
    AiConversation, AiMessage, Application, ApplicationPassPlan, ApplicationStatusHistory, AtsAnalysis, CandidateEducation, CandidateExperience, CandidatePlan, CandidateProfile, CandidateProject,
    CandidateSkill, ChatConversation,
    ChatConversationMember, ChatMessage, Company, Interview, Job, JobCategory, JobSkill, MockInterview, MockInterviewQuestion, MockInterviewReport, Notification, Payment, RecruiterProfile,
    SavedJob, Short, ShortComment, ShortCommentLike, ShortLike, Skill, User, UserPreference
};

