import generateShortUploadSignature, {
    getUploadedShortDetails,
} from "../services/cloudinaryService.js";

import Job from "../models/Job.js";
import RecruiterProfile from "../models/RecruiterProfile.js";
import Short from "../models/Short.js";
import asyncHandler from "../utils/asyncHandler.js";

export const generateUploadSignature = asyncHandler(
    async (req, res) => {
        const uploadData = generateShortUploadSignature(
            req.user.id
        );

        return res.status(200).json({
            success: true,
            message: "Upload signature generated successfully",
            data: uploadData,
        });
    }
);

export const completeShortUpload = asyncHandler(
    async (req, res) => {
        const { publicId, jobId, caption } = req.body;

        // 1. Validate required public ID
        if (
            !publicId ||
            typeof publicId !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Video public ID is required",
            });
        }

        // 2. Find recruiter's profile
        const recruiterProfile =
            await RecruiterProfile.findOne({
                where: {
                    userId: req.user.id,
                },
            });

        if (!recruiterProfile) {
            return res.status(404).json({
                success: false,
                message: "Recruiter profile not found",
            });
        }

        // 3. Get actual video details from Cloudinary
        const video = await getUploadedShortDetails(
            publicId
        );

        console.log("Cloudinary video details:", video);

        console.log("Video duration:", video.duration);
        console.log("Video format:", video.format);
        console.log("Video resource type:", video.resource_type);

        // 4. Verify video belongs to this recruiter
        const expectedFolder =
            `jobbridge/shorts/${req.user.id}`;

        const belongsToRecruiter =
            video.asset_folder === expectedFolder ||
            video.public_id.startsWith(
                `${expectedFolder}/`
            );

        if (!belongsToRecruiter) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to use this video",
            });
        }

        // 5. Verify resource type
        if (video.resource_type !== "video") {
            return res.status(400).json({
                success: false,
                message: "Uploaded file must be a video",
            });
        }

        // 6. Validate video format
        if (video.format !== "mp4") {
            return res.status(400).json({
                success: false,
                message: "Only MP4 videos are allowed",
            });
        }

        // 7. Validate duration (maximum 60 seconds)
        const videoDuration = Number(video.duration);

        if (
            !Number.isFinite(videoDuration) ||
            videoDuration < 1 ||
            videoDuration > 60
        ) {
            return res.status(400).json({
                success: false,
                message: "Video duration must be between 1 and 60 seconds",
            });
        }

        // 8. Validate file size (maximum 100 MB)
        const maxFileSize = 100 * 1024 * 1024;

        if (video.bytes > maxFileSize) {
            return res.status(400).json({
                success: false,
                message: "Video size cannot exceed 100 MB",
            });
        }

        // 9. Prevent duplicate video records
        const existingShort = await Short.findOne({
            where: {
                videoPublicId: publicId,
            },
        });

        if (existingShort) {
            return res.status(409).json({
                success: false,
                message: "This video has already been uploaded",
            });
        }

        // 10. Validate optional job association
        if (jobId !== undefined && jobId !== null) {
            const job = await Job.findOne({
                where: {
                    id: jobId,
                    recruiterId: recruiterProfile.id,
                },
            });

            if (!job) {
                return res.status(404).json({
                    success: false,
                    message: "Job not found or does not belong to you",
                });
            }
        }

        // 11. Save Short in database
        const short = await Short.create({
            recruiterId: recruiterProfile.id,
            jobId: jobId || null,
            caption: caption || null,
            videoUrl: video.secure_url,
            videoPublicId: video.public_id,
            duration: Math.round(videoDuration),
            status: "PUBLISHED",
        });

        return res.status(201).json({
            success: true,
            message: "Short uploaded successfully",
            data: {
                short,
            },
        });
    }
);
