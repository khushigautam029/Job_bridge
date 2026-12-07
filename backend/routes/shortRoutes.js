
import express from "express";

import {
    completeShortUpload,
    deleteShort,
    generateUploadSignature,
    getMyShorts,
    getShortById,
    updateShort,
} from "../controllers/shortController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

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

router.get(
    "/my-shorts",
    authMiddleware,
    roleMiddleware("RECRUITER"),
    getMyShorts
);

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

export default router;