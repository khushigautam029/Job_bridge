import multer from "multer";

const blockedExtensions = new Set([
    ".apk", ".app", ".bat", ".cmd", ".com", ".dmg", ".dll", ".exe",
    ".htm", ".html", ".iso", ".jar", ".js", ".msi", ".php", ".pl",
    ".ps1", ".py", ".rb", ".scr", ".sh", ".vbs",
]);

const uploadChatAttachment = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, callback) => {
        const extension = file.originalname.match(/\.[^.]+$/)?.[0]?.toLowerCase() || "";
        if (blockedExtensions.has(extension)) {
            const error = new Error("This file type cannot be shared in chat");
            error.statusCode = 400;
            return callback(error);
        }
        callback(null, true);
    },
}).single("attachment");

export default uploadChatAttachment;
