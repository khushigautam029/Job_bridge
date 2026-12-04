
import express from "express";
import { generateUploadSignature } from "../controllers/shortController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

router.post(
    "/upload-signature",
    authMiddleware,
    roleMiddleware("RECRUITER"),
    generateUploadSignature
);

export default router;