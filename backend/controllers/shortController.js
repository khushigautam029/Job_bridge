
import generateShortUploadSignature from "../services/cloudinaryService.js";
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