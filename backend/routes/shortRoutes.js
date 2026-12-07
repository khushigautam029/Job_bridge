
import express from "express";

import {
    completeShortUpload,
    generateUploadSignature,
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

export default router;