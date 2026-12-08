
import express from "express";

import {
    addShortComment,
    completeShortUpload,
    deleteShort,
    deleteShortComment,
    generateUploadSignature,
    getCandidateShortsFeed,
    getMyShorts,
    getShortById,
    getShortComments,
    getShortCommentReplies,
    likeShort,
    likeShortComment,
    unlikeShort,
    unlikeShortComment,
    updateShort,
    updateShortComment,
} from "../controllers/shortController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Recruiter upload routes
router.post(
    "/upload-signature",
    authMiddleware,
    roleMiddleware("RECRUITER"),
    generateUploadSignature
);

router.post(
    "/complete-upload",
    authMiddleware,
    roleMiddleware("RECRUITER"),
    completeShortUpload
);

// Recruiter shorts
router.get(
    "/my-shorts",
    authMiddleware,
    roleMiddleware("RECRUITER"),
    getMyShorts
);

// Candidate shorts feed
router.get(
    "/feed",
    authMiddleware,
    roleMiddleware("CANDIDATE"),
    getCandidateShortsFeed
);

// Dynamic routes must come after static routes
router.get(
    "/:shortId",
    authMiddleware,
    roleMiddleware("RECRUITER"),
    getShortById
);

router.put(
    "/:shortId",
    authMiddleware,
    roleMiddleware("RECRUITER"),
    updateShort
);

router.delete(
    "/:shortId",
    authMiddleware,
    roleMiddleware("RECRUITER"),
    deleteShort
);

// Candidate like/unlike short
router.put(
    "/:shortId/like",
    authMiddleware,
    roleMiddleware("CANDIDATE"),
    likeShort
);

router.delete(
    "/:shortId/like",
    authMiddleware,
    roleMiddleware("CANDIDATE"),
    unlikeShort
);

// Candidate and recruiter comment routes
router.post(
    "/:shortId/comments",
    authMiddleware,
    roleMiddleware("CANDIDATE", "RECRUITER"),
    addShortComment
);

router.get(
    "/:shortId/comments",
    authMiddleware,
    roleMiddleware("CANDIDATE", "RECRUITER"),
    getShortComments
);

router.get(
    "/:shortId/comments/:commentId/replies",
    authMiddleware,
    roleMiddleware("CANDIDATE", "RECRUITER"),
    getShortCommentReplies
);

router.put(
    "/:shortId/comments/:commentId",
    authMiddleware,
    roleMiddleware("CANDIDATE", "RECRUITER"),
    updateShortComment
);

router.delete(
    "/:shortId/comments/:commentId",
    authMiddleware,
    roleMiddleware("CANDIDATE", "RECRUITER"),
    deleteShortComment
);

router.put(
    "/:shortId/comments/:commentId/like",
    authMiddleware,
    roleMiddleware("CANDIDATE", "RECRUITER"),
    likeShortComment
);

router.delete(
    "/:shortId/comments/:commentId/like",
    authMiddleware,
    roleMiddleware("CANDIDATE", "RECRUITER"),
    unlikeShortComment
);

export default router;