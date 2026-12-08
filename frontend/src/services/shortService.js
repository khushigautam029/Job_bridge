import axios from "axios";
import api from "./api";

const getData = (response) => response.data.data;

export const getMyShorts = async ({ page = 1, limit = 10, signal } = {}) => {
    const response = await api.get("/shorts/my-shorts", {
        params: { page, limit },
        signal,
    });
    return getData(response);
};

export const getCandidateShortsFeed = async ({
    page = 1,
    limit = 10,
    signal,
} = {}) => {
    const response = await api.get("/shorts/feed", {
        params: { page, limit },
        signal,
    });
    return getData(response);
};

export const getShortUploadSignature = async () => {
    const response = await api.post("/shorts/upload-signature");
    return getData(response);
};

export const uploadShortVideo = async (
    file,
    signature,
    onUploadProgress,
    signal
) => {
    if (
        !signature?.cloudName ||
        !signature.apiKey ||
        !signature.signature ||
        !signature.timestamp ||
        !signature.folder
    ) {
        throw new Error("Video upload is not configured. Please contact support.");
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("api_key", signature.apiKey);
    formData.append("timestamp", String(signature.timestamp));
    formData.append("signature", signature.signature);
    formData.append("folder", signature.folder);

    const response = await axios.post(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(signature.cloudName)}/video/upload`,
        formData,
        { onUploadProgress, signal }
    );
    return response.data;
};

export const publishShort = async ({ publicId, caption, jobId }) => {
    const response = await api.post("/shorts/complete-upload", {
        publicId,
        caption,
        jobId,
    });
    return getData(response).short;
};

export const deleteShort = async (shortId) =>
    api.delete(`/shorts/${encodeURIComponent(shortId)}`);

export const likeShort = async (shortId) => {
    const response = await api.put(
        `/shorts/${encodeURIComponent(shortId)}/like`
    );
    return getData(response);
};

export const unlikeShort = async (shortId) => {
    const response = await api.delete(
        `/shorts/${encodeURIComponent(shortId)}/like`
    );
    return getData(response);
};

export const getShortComments = async (
    shortId,
    { page = 1, limit = 20, signal } = {}
) => {
    const response = await api.get(
        `/shorts/${encodeURIComponent(shortId)}/comments`,
        { params: { page, limit }, signal }
    );
    return getData(response);
};

export const getShortCommentReplies = async (
    shortId,
    commentId,
    { page = 1, limit = 3, signal } = {}
) => {
    const response = await api.get(
        `/shorts/${encodeURIComponent(shortId)}/comments/${encodeURIComponent(commentId)}/replies`,
        { params: { page, limit }, signal }
    );
    return getData(response);
};

export const addShortComment = async (shortId, comment, parentCommentId = null) => {
    const response = await api.post(
        `/shorts/${encodeURIComponent(shortId)}/comments`,
        { comment, parentCommentId }
    );
    return getData(response).comment;
};

export const likeShortComment = async (shortId, commentId) => {
    const response = await api.put(
        `/shorts/${encodeURIComponent(shortId)}/comments/${encodeURIComponent(commentId)}/like`
    );
    return getData(response);
};

export const unlikeShortComment = async (shortId, commentId) => {
    const response = await api.delete(
        `/shorts/${encodeURIComponent(shortId)}/comments/${encodeURIComponent(commentId)}/like`
    );
    return getData(response);
};

export const updateShortComment = async (shortId, commentId, comment) => {
    const response = await api.put(
        `/shorts/${encodeURIComponent(shortId)}/comments/${encodeURIComponent(commentId)}`,
        { comment }
    );
    return getData(response).comment;
};
