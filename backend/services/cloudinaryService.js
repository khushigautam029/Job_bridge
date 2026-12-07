
import cloudinary from "../config/cloudinary.js";

const generateShortUploadSignature = (userId) => {
    if (
        !process.env.CLOUDINARY_CLOUD_NAME ||
        !process.env.CLOUDINARY_API_KEY ||
        !process.env.CLOUDINARY_API_SECRET
    ) {
        throw new Error("Cloudinary video uploads are not configured.");
    }

    const timestamp = Math.round(Date.now() / 1000);

    const folder = `jobbridge/shorts/${userId}`;

    const paramsToSign = {
        timestamp,
        folder,
    };

    const signature = cloudinary.utils.api_sign_request(
        paramsToSign,
        process.env.CLOUDINARY_API_SECRET
    );

    return {
        timestamp,
        signature,
        folder,
        cloudName: process.env.CLOUDINARY_CLOUD_NAME,
        apiKey: process.env.CLOUDINARY_API_KEY,
    };
};

export default generateShortUploadSignature;


export const getUploadedShortDetails = async (publicId) => {
    const video = await cloudinary.api.resource(
        publicId,
        {
            resource_type: "video",
            media_metadata: true,
        }
    );

    return video;
};

export const deleteShortVideo = async (publicId) => {
    const result = await cloudinary.uploader.destroy(
        publicId,
        {
            resource_type: "video",
        }
    );
    return result;
};
