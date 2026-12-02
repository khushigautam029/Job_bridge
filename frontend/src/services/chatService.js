import api from "./api";

export const getChatInbox = async () => (await api.get("/chat/inbox")).data;

export const getJobGroupChat = async (jobId) =>
    (await api.get(`/chat/jobs/${jobId}/group`)).data;

export const createJobGroupChat = async (jobId) =>
    (await api.post(`/chat/jobs/${jobId}/group`)).data;

export const getMyGroupChats = async () =>
    (await api.get("/chat/groups")).data;

export const requestChat = async (applicationId) =>
    (await api.post("/chat/conversations", { applicationId })).data;

export const updateChatRequest = async (conversationId, status) =>
    (await api.patch(`/chat/conversations/${conversationId}/status`, { status })).data;

export const getChatMessages = async (conversationId) =>
    (await api.get(`/chat/conversations/${conversationId}/messages`)).data;

export const sendChatMessage = async (conversationId, message, attachment) => {
    const body = new FormData();
    if (message) body.append("message", message);
    if (attachment) body.append("attachment", attachment);
    return (await api.post(`/chat/conversations/${conversationId}/messages`, body)).data;
};

export const downloadChatAttachment = async (messageId) =>
    (await api.get(`/chat/messages/${messageId}/attachment`, { responseType: "blob" })).data;

export const markChatRead = async (conversationId) =>
    (await api.patch(`/chat/conversations/${conversationId}/read`)).data;
