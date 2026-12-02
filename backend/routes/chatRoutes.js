
import express from "express";

import protect from "../middleware/authMiddleware.js";
import uploadChatAttachment from "../middleware/uploadChatAttachment.js";

import {
    createConversation,
    downloadChatAttachment,
    getConversationByApplication,
    getConversationMessages,
    getInbox,
    markConversationRead,
    sendMessage,
    updateConversationStatus,
} from "../controllers/chatController.js";
import { getOrCreateJobGroupChat, listMyJobGroupChats } from "../controllers/groupChatController.js";

const router = express.Router();

// All chat routes require authentication
router.use(protect);

router.get("/inbox", getInbox);
router.get("/groups", listMyJobGroupChats);
router.get("/jobs/:jobId/group", getOrCreateJobGroupChat);
router.post("/jobs/:jobId/group", getOrCreateJobGroupChat);
router.get("/messages/:messageId/attachment", downloadChatAttachment);

// Create a conversation
router.post("/conversations", createConversation);

// Get conversation using application ID
router.get(
    "/conversations/application/:applicationId",
    getConversationByApplication
);

router.patch(
    "/conversations/:conversationId/read",
    markConversationRead
);

// Approve, decline, or close conversation
router.patch(
    "/conversations/:conversationId/status",
    updateConversationStatus
);

// Get conversation messages
router.get(
    "/conversations/:conversationId/messages",
    getConversationMessages
);

router.post(
    "/conversations/:conversationId/messages",
    uploadChatAttachment,
    sendMessage
);

export default router;
