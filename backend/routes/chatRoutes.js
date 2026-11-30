
import express from "express";

import protect from "../middleware/authMiddleware.js";

import {
    createConversation,
    getConversationByApplication,
    getConversationMessages,
    sendMessage,
    updateConversationStatus,
} from "../controllers/chatController.js";

const router = express.Router();

// All chat routes require authentication
router.use(protect);

// Create a conversation
router.post("/conversations", createConversation);

// Get conversation using application ID
router.get(
    "/conversations/application/:applicationId",
    getConversationByApplication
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
    sendMessage
);

export default router;
