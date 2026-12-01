import path from "path";

export const chatUploadDirectory = path.join(
    process.env.AWS_LAMBDA_FUNCTION_NAME ? "/tmp/jobbridge-private" : process.cwd(),
    "private_uploads",
    "chat",
);

export const resolveChatAttachmentPath = (storedName) => {
    if (!storedName || path.basename(storedName) !== storedName) return null;
    return path.join(chatUploadDirectory, storedName);
};
