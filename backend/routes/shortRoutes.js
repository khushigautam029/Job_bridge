
import express from "express";

import {
    completeShortUpload,
    deleteShort,
    generateUploadSignature,
    getCandidateShortsFeed,
    getMyShorts,
    getShortById,
    likeShort,
    unlikeShort,
    updateShort,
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

export default router;