import { Op, col, fn } from "sequelize";
import Company from "../models/Company.js";
import {
    CandidateProfile,
    Job,
    RecruiterProfile,
    Short,
    ShortComment,
    ShortLike,
    User
} from "../models/index.js";
import generateShortUploadSignature, {
    deleteShortVideo,
    getUploadedShortDetails,
} from "../services/cloudinaryService.js";
import asyncHandler from "../utils/asyncHandler.js";

const getShortCommentInclude = () => ({
    model: ShortComment,
    as: "comments",
    attributes: ["id", "shortId", "candidateId", "comment", "createdAt"],
    separate: true,
    limit: 3,
    order: [["createdAt", "DESC"], ["id", "DESC"]],
    include: [
        {
            model: CandidateProfile,
            as: "candidate",
            attributes: ["id", "profileImage"],
            required: true,
            include: [
                {
                    model: User,
                    as: "user",
                    attributes: ["id", "name"],
                    required: true,
                    where: { isActive: true },
                },
            ],
        },
    ],
});

const addShortEngagementData = async (shorts, candidateId = null) => {
    if (shorts.length === 0) return [];

    const shortIds = shorts.map((short) => short.id);
    const where = { shortId: { [Op.in]: shortIds } };
    const [likeCounts, commentCounts, candidateLikes] = await Promise.all([
        ShortLike.findAll({
            attributes: ["shortId", [fn("COUNT", col("id")), "count"]],
            where,
            group: ["shortId"],
            raw: true,
        }),
        ShortComment.findAll({
            attributes: ["shortId", [fn("COUNT", col("id")), "count"]],
            where,
            group: ["shortId"],
            raw: true,
        }),
        candidateId
            ? ShortLike.findAll({
                attributes: ["shortId"],
                where: { ...where, candidateId },
                raw: true,
            })
            : Promise.resolve([]),
    ]);

    const likeCountByShortId = new Map(
        likeCounts.map((item) => [Number(item.shortId), Number(item.count)])
    );
    const commentCountByShortId = new Map(
        commentCounts.map((item) => [Number(item.shortId), Number(item.count)])
    );
    const likedShortIds = new Set(
        candidateLikes.map((like) => Number(like.shortId))
    );

    return shorts.map((short) => {
        const shortData = short.toJSON();
        return {
            ...shortData,
            comments: (shortData.comments || []).map((comment) => ({
                ...comment,
                isOwn: candidateId !== null && comment.candidateId === candidateId,
            })),
            likeCount: likeCountByShortId.get(short.id) || 0,
            commentCount: commentCountByShortId.get(short.id) || 0,
            isLiked: likedShortIds.has(short.id),
        };
    });
};

const parsePositiveId = (value) => {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
};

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

        if (
            caption !== undefined &&
            caption !== null &&
            (typeof caption !== "string" || caption.trim().length > 2000)
        ) {
            return res.status(400).json({
                success: false,
                message: "Caption must be a string of 2000 characters or fewer",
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

        if (!Number.isFinite(Number(video.bytes)) || Number(video.bytes) > maxFileSize) {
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
            caption: caption?.trim() || null,
            videoUrl: video.secure_url,
            videoPublicId: video.public_id,
            duration: Math.round(videoDuration),
            status: "PUBLISHED",
        });
        const publishedShort = await Short.findByPk(short.id, {
            include: [
                {
                    model: RecruiterProfile,
                    as: "recruiter",
                    attributes: ["id", "designation"],
                    include: [
                        {
                            model: User,
                            as: "user",
                            attributes: ["id", "name"],
                        },
                        {
                            model: Company,
                            as: "company",
                            attributes: ["id", "name", "logo"],
                            required: false,
                        },
                    ],
                },
                getShortCommentInclude(),
            ],
        });
        const [shortWithEngagement] = await addShortEngagementData([publishedShort]);

        return res.status(201).json({
            success: true,
            message: "Short uploaded successfully",
            data: {
                short: shortWithEngagement,
            },
        });
    }
);


export const getMyShorts = asyncHandler(
    async (req, res) => {
        // 1. Get pagination values from query parameters
        const page =
            req.query.page === undefined
                ? 1
                : Number(req.query.page);

        const limit =
            req.query.limit === undefined
                ? 10
                : Number(req.query.limit);

        // 2. Validate pagination values
        if (
            !Number.isInteger(page) ||
            page < 1 ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 50
        ) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 50",
            });
        }

        // 3. Find the logged-in recruiter's profile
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

        // 4. Calculate offset for pagination
        const offset = (page - 1) * limit;

        // 5. Fetch recruiter's Shorts with associated job details
        const { count, rows: shorts } =
            await Short.findAndCountAll({
                where: {
                    recruiterId: recruiterProfile.id,
                    status: "PUBLISHED",
                },

                include: [
                    {
                        model: RecruiterProfile,
                        as: "recruiter",
                        attributes: ["id", "designation"],
                        include: [
                            {
                                model: User,
                                as: "user",
                                attributes: ["id", "name"],
                            },
                            {
                                model: Company,
                                as: "company",
                                attributes: ["id", "name", "logo"],
                                required: false,
                            },
                        ],
                    },
                    {
                        model: Job,
                        as: "job",
                        attributes: [
                            "id",
                            "title",
                            "location",
                            "jobType",
                            "workMode",
                            "status",
                        ],
                        required: false,
                    },
                    getShortCommentInclude(),
                ],

                order: [
                    ["createdAt", "DESC"],
                    ["id", "DESC"],
                ],

                limit,
                offset,
            });

        // 6. Calculate total pages
        const totalPages = Math.ceil(count / limit);
        const shortsWithEngagement = await addShortEngagementData(shorts);

        // 7. Return response
        return res.status(200).json({
            success: true,
            message: "Shorts fetched successfully",
            data: {
                shorts: shortsWithEngagement,
                pagination: {
                    currentPage: page,
                    limit,
                    totalShorts: count,
                    totalPages,
                    hasNextPage: page < totalPages,
                    hasPreviousPage: page > 1,
                },
            },
        });
    }
);


export const getShortById = asyncHandler(
    async (req, res) => {
        // 1. Get Short ID from route parameters
        const { shortId } = req.params;

        // 2. Validate Short ID
        const id = Number(shortId);

        if (
            !Number.isInteger(id) ||
            id <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid Short ID",
            });
        }

        // 3. Find the logged-in recruiter's profile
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

        // 4. Find Short belonging to this recruiter
        const short = await Short.findOne({
            where: {
                id,
                recruiterId: recruiterProfile.id,
            },

            // 5. Include associated Job details
            include: [
                {
                    model: Job,
                    as: "job",
                    attributes: [
                        "id",
                        "title",
                        "location",
                        "jobType",
                        "workMode",
                        "status",
                    ],
                    required: false,
                },
                getShortCommentInclude(),
            ],
        });

        // 6. Check whether Short exists
        if (!short) {
            return res.status(404).json({
                success: false,
                message: "Short not found",
            });
        }

        // 7. Return Short details
        return res.status(200).json({
            success: true,
            message: "Short fetched successfully",
            data: {
                short,
            },
        });
    }
);



export const updateShort = asyncHandler(
    async (req, res) => {
        // 1. Get Short ID
        const id = Number(req.params.shortId);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid Short ID",
            });
        }

        const { caption, jobId } = req.body;

        // 2. Check whether at least one field is provided
        if (
            caption === undefined &&
            jobId === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide caption or jobId to update",
            });
        }

        // 3. Validate caption
        if (
            caption !== undefined &&
            caption !== null &&
            typeof caption !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Caption must be a string or null",
            });
        }

        if (
            typeof caption === "string" &&
            caption.length > 2000
        ) {
            return res.status(400).json({
                success: false,
                message: "Caption cannot exceed 2000 characters",
            });
        }

        // 4. Find recruiter profile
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

        // 5. Find Short belonging to this recruiter
        const short = await Short.findOne({
            where: {
                id,
                recruiterId: recruiterProfile.id,
            },
        });

        if (!short) {
            return res.status(404).json({
                success: false,
                message: "Short not found",
            });
        }

        // 6. Validate optional job association
        if (jobId !== undefined && jobId !== null) {
            const validJobId = Number(jobId);

            if (
                !Number.isInteger(validJobId) ||
                validJobId <= 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Job ID",
                });
            }

            const job = await Job.findOne({
                where: {
                    id: validJobId,
                    recruiterId: recruiterProfile.id,
                },
            });

            if (!job) {
                return res.status(404).json({
                    success: false,
                    message: "Job not found or does not belong to you",
                });
            }

            short.jobId = validJobId;
        } else if (jobId === null) {
            // Remove associated job
            short.jobId = null;
        }

        // 7. Update caption if provided
        if (caption !== undefined) {
            short.caption = caption;
        }

        // 8. Save changes
        await short.save();

        // 9. Fetch updated Short with Job details
        const updatedShort = await Short.findOne({
            where: {
                id: short.id,
                recruiterId: recruiterProfile.id,
            },
            include: [
                {
                    model: Job,
                    as: "job",
                    attributes: [
                        "id",
                        "title",
                        "location",
                        "jobType",
                        "workMode",
                        "status",
                    ],
                    required: false,
                },
                getShortCommentInclude(),
            ],
        });

        return res.status(200).json({
            success: true,
            message: "Short updated successfully",
            data: {
                short: updatedShort,
            },
        });
    }
);


export const deleteShort = asyncHandler(
    async (req, res) => {
        // 1. Get Short ID
        const id = Number(req.params.shortId);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid Short ID",
            });
        }

        // 2. Find recruiter profile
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

        // 3. Find Short belonging to this recruiter
        const short = await Short.findOne({
            where: {
                id,
                recruiterId: recruiterProfile.id,
            },
        });

        if (!short) {
            return res.status(404).json({
                success: false,
                message: "Short not found",
            });
        }

        // 4. Delete video from Cloudinary
        const cloudinaryResult = await deleteShortVideo(
            short.videoPublicId
        );

        // 5. Check Cloudinary deletion result
        if (
            cloudinaryResult.result !== "ok" &&
            cloudinaryResult.result !== "not found"
        ) {
            return res.status(502).json({
                success: false,
                message: "Unable to delete video from Cloudinary",
            });
        }

        // 6. Delete Short record from MySQL
        await short.destroy();

        // 7. Send response
        return res.status(200).json({
            success: true,
            message: "Short deleted successfully",
        });
    }
);


export const getCandidateShortsFeed = asyncHandler(async (req, res) => {
    // 1. Get pagination values
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

    // 2. Validate pagination
    if (
        !Number.isInteger(page) ||
        page < 1 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 50
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid pagination values",
        });
    }

    const offset = (page - 1) * limit;

    // 3. Find the logged-in candidate's profile
    const candidateProfile = await CandidateProfile.findOne({
        where: {
            userId: req.user.id,
        },
        attributes: ["id"],
    });

    if (!candidateProfile) {
        return res.status(404).json({
            success: false,
            message: "Candidate profile not found",
        });
    }

    // 4. Fetch published Shorts
    const { count, rows: shorts } = await Short.findAndCountAll({
        where: {
            status: "PUBLISHED",
        },

        include: [
            {
                model: RecruiterProfile,
                as: "recruiter",
                attributes: ["id", "designation"],
                required: true,

                include: [
                    {
                        model: User,
                        as: "user",
                        attributes: ["id", "name"],
                        where: {
                            isActive: true,
                        },
                        required: true,
                    },
                    {
                        model: Company,
                        as: "company",
                        attributes: [
                            "id",
                            "name",
                            "logo",
                            "website",
                            "location",
                        ],
                        required: false,
                    },
                ],
            },
            {
                model: Job,
                as: "job",
                attributes: [
                    "id",
                    "title",
                    "location",
                    "jobType",
                    "workMode",
                    "status",
                ],
                required: false,
            },
            getShortCommentInclude(),
        ],

        // Latest Shorts first
        order: [
            ["createdAt", "DESC"],
            ["id", "DESC"],
        ],

        limit,
        offset,
        distinct: true,
    });

    // 5. Get the IDs of Shorts on the current page
    const shortsWithLikeData = await addShortEngagementData(
        shorts,
        candidateProfile.id
    );

    // 8. Pagination details
    const totalPages = Math.ceil(count / limit);

    return res.status(200).json({
        success: true,
        message: "Shorts feed fetched successfully",

        data: {
            shorts: shortsWithLikeData,

            pagination: {
                currentPage: page,
                limit,
                totalShorts: count,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        },
    });
});

export const likeShort = asyncHandler(async (req, res) => {
    const { shortId } = req.params;
    const id = parsePositiveId(shortId);
    if (!id) {
        return res.status(400).json({ success: false, message: "Invalid Short ID" });
    }

    // 1. Find the candidate profile using the logged-in user's ID
    const candidateProfile = await CandidateProfile.findOne({
        where: {
            userId: req.user.id,
        },
    });

    if (!candidateProfile) {
        return res.status(404).json({
            success: false,
            message: "Candidate profile not found",
        });
    }

    // 2. Check whether the short exists and is published
    const short = await Short.findOne({
        where: {
            id,
            status: "PUBLISHED",
        },
    });

    if (!short) {
        return res.status(404).json({
            success: false,
            message: "Short not found",
        });
    }

    // 3. Create a like if it does not already exist
    const [like, created] = await ShortLike.findOrCreate({
        where: {
            shortId: short.id,
            candidateId: candidateProfile.id,
        },
        defaults: {
            shortId: short.id,
            candidateId: candidateProfile.id,
        },
    });

    // 4. Get the updated like count
    const likeCount = await ShortLike.count({
        where: {
            shortId: short.id,
        },
    });

    return res.status(200).json({
        success: true,
        message: created
            ? "Short liked successfully"
            : "You have already liked this short",
        data: {
            shortId: short.id,
            liked: true,
            likeCount,
        },
    });
});



export const unlikeShort = asyncHandler(async (req, res) => {
    const { shortId } = req.params;
    const id = parsePositiveId(shortId);
    if (!id) {
        return res.status(400).json({ success: false, message: "Invalid Short ID" });
    }

    // 1. Find the candidate profile
    const candidateProfile = await CandidateProfile.findOne({
        where: {
            userId: req.user.id,
        },
    });

    if (!candidateProfile) {
        return res.status(404).json({
            success: false,
            message: "Candidate profile not found",
        });
    }

    // 2. Check whether the short exists
    const short = await Short.findOne({
        where: {
            id,
            status: "PUBLISHED",
        },
    });

    if (!short) {
        return res.status(404).json({
            success: false,
            message: "Short not found",
        });
    }

    // 3. Remove the candidate's like
    await ShortLike.destroy({
        where: {
            shortId: short.id,
            candidateId: candidateProfile.id,
        },
    });

    // 4. Get the updated like count
    const likeCount = await ShortLike.count({
        where: {
            shortId: short.id,
        },
    });

    return res.status(200).json({
        success: true,
        message: "Short unliked successfully",
        data: {
            shortId: short.id,
            liked: false,
            likeCount,
        },
    });
});



export const addShortComment = asyncHandler(async (req, res) => {
    const { shortId } = req.params;
    const { comment } = req.body;
    const id = parsePositiveId(shortId);

    if (!id) {
        return res.status(400).json({ success: false, message: "Invalid Short ID" });
    }

    // 1. Validate comment
    if (!comment || typeof comment !== "string" || !comment.trim()) {
        return res.status(400).json({
            success: false,
            message: "Comment cannot be empty",
        });
    }

    if (comment.trim().length > 2000) {
        return res.status(400).json({
            success: false,
            message: "Comment cannot exceed 2000 characters",
        });
    }

    // 2. Find candidate profile
    const candidateProfile = await CandidateProfile.findOne({
        where: {
            userId: req.user.id,
        },
    });

    if (!candidateProfile) {
        return res.status(404).json({
            success: false,
            message: "Candidate profile not found",
        });
    }

    // 3. Check whether the short exists and is published
    const short = await Short.findOne({
        where: {
            id,
            status: "PUBLISHED",
        },
    });

    if (!short) {
        return res.status(404).json({
            success: false,
            message: "Short not found",
        });
    }

    // 4. Create comment
    const newComment = await ShortComment.create({
        shortId: short.id,
        candidateId: candidateProfile.id,
        comment: comment.trim(),
    });

    // 5. Fetch comment with candidate details
    const savedComment = await ShortComment.findByPk(newComment.id, {
        include: [
            {
                model: CandidateProfile,
                as: "candidate",
                attributes: ["id", "profileImage"],
                include: [
                    {
                        model: User,
                        as: "user",
                        attributes: ["id", "name"],
                    },
                ],
            },
        ],
    });

    return res.status(201).json({
        success: true,
        message: "Comment added successfully",
        data: {
            comment: savedComment,
        },
    });
});

export const getShortComments = asyncHandler(async (req, res) => {
    const { shortId } = req.params;
    const id = parsePositiveId(shortId);
    if (!id) {
        return res.status(400).json({ success: false, message: "Invalid Short ID" });
    }

    // 1. Pagination
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    if (
        !Number.isInteger(page) ||
        page < 1 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 50
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid pagination values",
        });
    }

    const offset = (page - 1) * limit;

    // 2. Check published short
    const short = await Short.findOne({
        where: {
            id,
            status: "PUBLISHED",
        },
        attributes: ["id"],
    });

    if (!short) {
        return res.status(404).json({
            success: false,
            message: "Short not found",
        });
    }

    // 3. Fetch comments
    const { count, rows: comments } =
        await ShortComment.findAndCountAll({
            where: {
                shortId: short.id,
            },

            include: [
                {
                    model: CandidateProfile,
                    as: "candidate",
                    attributes: ["id", "profileImage"],
                    required: true,
                    include: [
                        {
                            model: User,
                            as: "user",
                            attributes: ["id", "name"],
                            required: true,
                            where: {
                                isActive: true,
                            },
                        },
                    ],
                },
            ],

            order: [
                ["createdAt", "DESC"],
                ["id", "DESC"],
            ],

            limit,
            offset,
            distinct: true,
        });

    const totalPages = Math.ceil(count / limit);

    return res.status(200).json({
        success: true,
        message: "Comments fetched successfully",
        data: {
            comments: comments.map((comment) => ({
                ...comment.toJSON(),
                isOwn: comment.candidateId === candidateProfile.id,
            })),
            pagination: {
                currentPage: page,
                limit,
                totalComments: count,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        },
    });
});


export const updateShortComment = asyncHandler(async (req, res) => {
    const { shortId, commentId } = req.params;
    const { comment } = req.body;
    const id = parsePositiveId(shortId);
    const commentRecordId = parsePositiveId(commentId);

    if (!id || !commentRecordId) {
        return res.status(400).json({ success: false, message: "Invalid Short or comment ID" });
    }

    // 1. Validate comment
    if (!comment || typeof comment !== "string" || !comment.trim()) {
        return res.status(400).json({
            success: false,
            message: "Comment cannot be empty",
        });
    }

    if (comment.trim().length > 2000) {
        return res.status(400).json({
            success: false,
            message: "Comment cannot exceed 2000 characters",
        });
    }

    // 2. Find candidate profile
    const candidateProfile = await CandidateProfile.findOne({
        where: {
            userId: req.user.id,
        },
    });

    if (!candidateProfile) {
        return res.status(404).json({
            success: false,
            message: "Candidate profile not found",
        });
    }

    // 3. Find comment belonging to this candidate and short
    const existingComment = await ShortComment.findOne({
        where: {
            id: commentRecordId,
            shortId: id,
            candidateId: candidateProfile.id,
        },
    });

    if (!existingComment) {
        return res.status(404).json({
            success: false,
            message: "Comment not found or you are not authorized to edit it",
        });
    }

    // 4. Update comment
    await existingComment.update({
        comment: comment.trim(),
    });

    // 5. Fetch updated comment with candidate details
    const updatedComment = await ShortComment.findByPk(
        existingComment.id,
        {
            include: [
                {
                    model: CandidateProfile,
                    as: "candidate",
                    attributes: ["id", "profileImage"],
                    include: [
                        {
                            model: User,
                            as: "user",
                            attributes: ["id", "name"],
                        },
                    ],
                },
            ],
        }
    );

    return res.status(200).json({
        success: true,
        message: "Comment updated successfully",
        data: {
            comment: updatedComment,
        },
    });
});


export const deleteShortComment = asyncHandler(async (req, res) => {
    const { shortId, commentId } = req.params;
    const id = parsePositiveId(shortId);
    const commentRecordId = parsePositiveId(commentId);

    if (!id || !commentRecordId) {
        return res.status(400).json({ success: false, message: "Invalid Short or comment ID" });
    }

    // 1. Find candidate profile
    const candidateProfile = await CandidateProfile.findOne({
        where: {
            userId: req.user.id,
        },
    });

    if (!candidateProfile) {
        return res.status(404).json({
            success: false,
            message: "Candidate profile not found",
        });
    }

    // 2. Find comment belonging to this candidate and short
    const existingComment = await ShortComment.findOne({
        where: {
            id: commentRecordId,
            shortId: id,
            candidateId: candidateProfile.id,
        },
    });

    if (!existingComment) {
        return res.status(404).json({
            success: false,
            message: "Comment not found or you are not authorized to delete it",
        });
    }

    // 3. Delete comment
    await existingComment.destroy();

    return res.status(200).json({
        success: true,
        message: "Comment deleted successfully",
    });
});

