import { Op, col, fn } from "sequelize";
import Company from "../models/Company.js";
import {
    CandidateProfile,
    Job,
    RecruiterProfile,
    Short,
    ShortComment,
    ShortCommentLike,
    ShortLike,
    User
} from "../models/index.js";
import generateShortUploadSignature, {
    deleteShortVideo,
    getUploadedShortDetails,
} from "../services/cloudinaryService.js";
import asyncHandler from "../utils/asyncHandler.js";
import { STATUS_CODES } from "../utils/setConstants.js";

const getShortCommentAuthorInclude = () => [
    {
        model: CandidateProfile,
        as: "candidate",
        attributes: ["id", "profileImage"],
        required: false,
        include: [
            {
                model: User,
                as: "user",
                attributes: ["id", "name"],
                required: false,
                where: { isActive: true },
            },
        ],
    },
    {
        model: RecruiterProfile,
        as: "recruiter",
        attributes: ["id", "designation"],
        required: false,
        include: [
            {
                model: User,
                as: "user",
                attributes: ["id", "name"],
                required: false,
                where: { isActive: true },
            },
            {
                model: Company,
                as: "company",
                attributes: ["id", "name", "logo"],
                required: false,
            },
        ],
    },
];

const getShortCommentParentInclude = () => ({
    model: ShortComment,
    as: "parentComment",
    attributes: ["id", "candidateId", "recruiterId"],
    include: getShortCommentAuthorInclude(),
});

const getShortCommentRepliesInclude = () => ({
    model: ShortComment,
    as: "replies",
    attributes: [
        "id",
        "shortId",
        "candidateId",
        "recruiterId",
        "parentCommentId",
        "threadRootId",
        "comment",
        "createdAt",
    ],
    separate: true,
    order: [["createdAt", "ASC"], ["id", "ASC"]],
    limit: 3,
    include: [
        ...getShortCommentAuthorInclude(),
        getShortCommentParentInclude(),
    ],
});

const getShortCommentInclude = () => ({
    model: ShortComment,
    as: "comments",
    attributes: [
        "id",
        "shortId",
        "candidateId",
        "recruiterId",
        "parentCommentId",
        "threadRootId",
        "comment",
        "createdAt",
    ],
    where: { parentCommentId: null },
    separate: true,
    limit: 3,
    order: [["createdAt", "DESC"], ["id", "DESC"]],
    include: [
        ...getShortCommentAuthorInclude(),
        getShortCommentRepliesInclude(),
    ],
});

const getShortActor = async (req) => {
    if (req.user.role?.toUpperCase() === "RECRUITER") {
        const profile = await RecruiterProfile.findOne({
            where: { userId: req.user.id },
            attributes: ["id"],
        });
        return profile ? { recruiterId: profile.id, candidateId: null } : null;
    }

    const profile = await CandidateProfile.findOne({
        where: { userId: req.user.id },
        attributes: ["id"],
    });
    return profile ? { candidateId: profile.id, recruiterId: null } : null;
};

const addShortEngagementData = async (shorts, actor = null) => {
    if (shorts.length === 0) return [];

    const shortIds = shorts.map((short) => short.id);
    const where = { shortId: { [Op.in]: shortIds } };
    const commentIds = shorts.flatMap((short) =>
        (short.comments || []).flatMap((comment) => [
            comment.id,
            ...(comment.replies || []).map((reply) => reply.id),
        ])
    );
    const [
        likeCounts,
        commentCounts,
        rootCommentCounts,
        candidateLikes,
        commentLikeCounts,
        actorCommentLikes,
        commentReplyCounts,
    ] = await Promise.all([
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
        ShortComment.findAll({
            attributes: ["shortId", [fn("COUNT", col("id")), "count"]],
            where: { ...where, parentCommentId: null },
            group: ["shortId"],
            raw: true,
        }),
        actor?.candidateId
            ? ShortLike.findAll({
                attributes: ["shortId"],
                where: { ...where, candidateId: actor.candidateId },
                raw: true,
            })
            : Promise.resolve([]),
        commentIds.length
            ? ShortCommentLike.findAll({
                attributes: ["commentId", [fn("COUNT", col("id")), "count"]],
                where: { commentId: { [Op.in]: commentIds } },
                group: ["commentId"],
                raw: true,
            })
            : Promise.resolve([]),
        commentIds.length && actor
            ? ShortCommentLike.findAll({
                attributes: ["commentId"],
                where: {
                    commentId: { [Op.in]: commentIds },
                    ...(actor.candidateId
                        ? { candidateId: actor.candidateId }
                        : { recruiterId: actor.recruiterId }),
                },
                raw: true,
            })
            : Promise.resolve([]),
        commentIds.length
            ? ShortComment.findAll({
                attributes: [
                    "parentCommentId",
                    [fn("COUNT", col("id")), "count"],
                ],
                where: { parentCommentId: { [Op.in]: commentIds } },
                group: ["parentCommentId"],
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
    const rootCommentCountByShortId = new Map(
        rootCommentCounts.map((item) => [Number(item.shortId), Number(item.count)])
    );
    const likedShortIds = new Set(
        candidateLikes.map((like) => Number(like.shortId))
    );
    const commentLikeCountById = new Map(
        commentLikeCounts.map((like) => [Number(like.commentId), Number(like.count)])
    );
    const likedCommentIds = new Set(
        actorCommentLikes.map((like) => Number(like.commentId))
    );
    const replyCountByParentId = new Map(
        commentReplyCounts.map((item) => [
            Number(item.parentCommentId),
            Number(item.count),
        ])
    );

    const enrichComment = (comment) => ({
        ...comment,
        repliesLoaded: Array.isArray(comment.replies),
        isOwn: Boolean(
            (actor?.candidateId && comment.candidateId === actor.candidateId) ||
            (actor?.recruiterId && comment.recruiterId === actor.recruiterId)
        ),
        likeCount: commentLikeCountById.get(comment.id) || 0,
        isLiked: likedCommentIds.has(comment.id),
        replyCount: replyCountByParentId.get(comment.id) || 0,
        replies: (comment.replies || []).map(enrichComment),
    });

    return shorts.map((short) => {
        const shortData = short.toJSON();
        return {
            ...shortData,
            comments: (shortData.comments || []).map(enrichComment),
            likeCount: likeCountByShortId.get(short.id) || 0,
            commentCount: commentCountByShortId.get(short.id) || 0,
            rootCommentCount:
                rootCommentCountByShortId.get(short.id) || 0,
            isLiked: likedShortIds.has(short.id),
        };
    });
};

const getShortUploadInclude = () => [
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
];

const getShortWithEngagement = async (shortId, recruiterId) => {
    const short = await Short.findByPk(shortId, {
        include: getShortUploadInclude(),
    });
    if (!short) return null;

    const [shortWithEngagement] = await addShortEngagementData([short], {
        recruiterId,
        candidateId: null,
    });
    return shortWithEngagement;
};

const rejectUploadedShort = async (res, publicId, message) => {
    const deletion = await deleteShortVideo(publicId);
    if (deletion.result !== "ok" && deletion.result !== "not found") {
        return res.status(STATUS_CODES.BAD_GATEWAY).json({
            success: false,
            message: "Invalid video could not be removed from Cloudinary",
            data: { uploadRemoved: false },
        });
    }

    return res.status(STATUS_CODES.BAD_REQUEST).json({
        success: false,
        message,
        data: { uploadRemoved: true },
    });
};

const addCommentEngagementData = async (comments, actor) => {
    if (comments.length === 0) return [];

    const commentIds = comments.flatMap((comment) => [
        comment.id,
        ...(comment.replies || []).map((reply) => reply.id),
    ]);
    const [likeCounts, actorLikes, commentReplyCounts] = await Promise.all([
        ShortCommentLike.findAll({
            attributes: ["commentId", [fn("COUNT", col("id")), "count"]],
            where: { commentId: { [Op.in]: commentIds } },
            group: ["commentId"],
            raw: true,
        }),
        ShortCommentLike.findAll({
            attributes: ["commentId"],
            where: {
                commentId: { [Op.in]: commentIds },
                ...(actor.candidateId
                    ? { candidateId: actor.candidateId }
                    : { recruiterId: actor.recruiterId }),
            },
            raw: true,
        }),
        ShortComment.findAll({
            attributes: ["parentCommentId", [fn("COUNT", col("id")), "count"]],
            where: { parentCommentId: { [Op.in]: commentIds } },
            group: ["parentCommentId"],
            raw: true,
        }),
    ]);

    const counts = new Map(
        likeCounts.map((like) => [Number(like.commentId), Number(like.count)])
    );
    const likedIds = new Set(actorLikes.map((like) => Number(like.commentId)));
    const replyCountByParentId = new Map(
        commentReplyCounts.map((item) => [
            Number(item.parentCommentId),
            Number(item.count),
        ])
    );
    const enrichComment = (comment) => {
        const data = typeof comment.toJSON === "function"
            ? comment.toJSON()
            : comment;
        return {
            ...data,
            repliesLoaded: Array.isArray(data.replies),
            isOwn: Boolean(
                (actor.candidateId && data.candidateId === actor.candidateId) ||
                (actor.recruiterId && data.recruiterId === actor.recruiterId)
            ),
            likeCount: counts.get(data.id) || 0,
            isLiked: likedIds.has(data.id),
            replyCount: replyCountByParentId.get(data.id) || 0,
            replies: (data.replies || []).map(enrichComment),
        };
    };

    return comments.map(enrichComment);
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

        return res.status(STATUS_CODES.OK).json({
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
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: "Video public ID is required",
            });
        }

        if (
            caption !== undefined &&
            caption !== null &&
            (typeof caption !== "string" || caption.trim().length > 2000)
        ) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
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
            return res.status(STATUS_CODES.NOT_FOUND).json({
                success: false,
                message: "Recruiter profile not found",
            });
        }

        const existingShort = await Short.findOne({
            where: { videoPublicId: publicId },
            attributes: ["id", "recruiterId", "status"],
        });
        if (existingShort) {
            if (
                existingShort.recruiterId !== recruiterProfile.id ||
                existingShort.status !== "PUBLISHED"
            ) {
                return res.status(STATUS_CODES.CONFLICT).json({
                    success: false,
                    message: "This video has already been uploaded",
                });
            }

            const shortWithEngagement = await getShortWithEngagement(
                existingShort.id,
                recruiterProfile.id
            );
            if (!shortWithEngagement) {
                return res.status(STATUS_CODES.NOT_FOUND).json({
                    success: false,
                    message: "Short not found",
                });
            }

            return res.status(STATUS_CODES.OK).json({
                success: true,
                message: "Short was already published",
                data: { short: shortWithEngagement },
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
            return res.status(STATUS_CODES.FORBIDDEN).json({
                success: false,
                message: "You are not authorized to use this video",
            });
        }

        // 5. Verify resource type
        if (video.resource_type !== "video") {
            return rejectUploadedShort(
                res,
                video.public_id,
                "Uploaded file must be a video"
            );
        }

        // 6. Validate video format
        if (video.format !== "mp4") {
            return rejectUploadedShort(
                res,
                video.public_id,
                "Only MP4 videos are allowed"
            );
        }

        // 7. Validate duration (maximum 60 seconds)
        const videoDuration = Number(video.duration);

        if (
            !Number.isFinite(videoDuration) ||
            videoDuration < 1 ||
            videoDuration > 60
        ) {
            return rejectUploadedShort(
                res,
                video.public_id,
                "Video duration must be between 1 and 60 seconds"
            );
        }

        // 8. Validate file size (maximum 100 MB)
        const maxFileSize = 100 * 1024 * 1024;

        if (!Number.isFinite(Number(video.bytes)) || Number(video.bytes) > maxFileSize) {
            return rejectUploadedShort(
                res,
                video.public_id,
                "Video size cannot exceed 100 MB"
            );
        }

        // 9. Validate optional job association
        if (jobId !== undefined && jobId !== null) {
            const job = await Job.findOne({
                where: {
                    id: jobId,
                    recruiterId: recruiterProfile.id,
                },
            });

            if (!job) {
                return res.status(STATUS_CODES.NOT_FOUND).json({
                    success: false,
                    message: "Job not found or does not belong to you",
                });
            }
        }

        // 10. Save Short in database
        const short = await Short.create({
            recruiterId: recruiterProfile.id,
            jobId: jobId || null,
            caption: caption?.trim() || null,
            videoUrl: video.secure_url,
            videoPublicId: video.public_id,
            duration: Math.round(videoDuration),
            status: "PUBLISHED",
        });
        const shortWithEngagement = await getShortWithEngagement(
            short.id,
            recruiterProfile.id
        );

        return res.status(STATUS_CODES.CREATED).json({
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
            return res.status(STATUS_CODES.BAD_REQUEST).json({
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
            return res.status(STATUS_CODES.NOT_FOUND).json({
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
        const shortsWithEngagement = await addShortEngagementData(shorts, {
            recruiterId: recruiterProfile.id,
            candidateId: null,
        });

        // 7. Return response
        return res.status(STATUS_CODES.OK).json({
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
            return res.status(STATUS_CODES.BAD_REQUEST).json({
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
            return res.status(STATUS_CODES.NOT_FOUND).json({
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
            return res.status(STATUS_CODES.NOT_FOUND).json({
                success: false,
                message: "Short not found",
            });
        }

        // 7. Return Short details
        return res.status(STATUS_CODES.OK).json({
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
            return res.status(STATUS_CODES.BAD_REQUEST).json({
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
            return res.status(STATUS_CODES.BAD_REQUEST).json({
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
            return res.status(STATUS_CODES.BAD_REQUEST).json({
                success: false,
                message: "Caption must be a string or null",
            });
        }

        if (
            typeof caption === "string" &&
            caption.length > 2000
        ) {
            return res.status(STATUS_CODES.BAD_REQUEST).json({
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
            return res.status(STATUS_CODES.NOT_FOUND).json({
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
            return res.status(STATUS_CODES.NOT_FOUND).json({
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
                return res.status(STATUS_CODES.BAD_REQUEST).json({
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
                return res.status(STATUS_CODES.NOT_FOUND).json({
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

        return res.status(STATUS_CODES.OK).json({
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
            return res.status(STATUS_CODES.BAD_REQUEST).json({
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
            return res.status(STATUS_CODES.NOT_FOUND).json({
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
            return res.status(STATUS_CODES.NOT_FOUND).json({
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
        return res.status(STATUS_CODES.OK).json({
            success: true,
            message: "Short deleted successfully",
        });
    }
);


export const getCandidateShortsFeed = asyncHandler(async (req, res) => {
    // 1. Get pagination values
    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);

    // 2. Validate pagination
    if (
        !Number.isInteger(page) ||
        page < 1 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 50
    ) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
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
        return res.status(STATUS_CODES.NOT_FOUND).json({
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
        { candidateId: candidateProfile.id, recruiterId: null }
    );

    // 8. Pagination details
    const totalPages = Math.ceil(count / limit);

    return res.status(STATUS_CODES.OK).json({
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
        return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Invalid Short ID" });
    }

    // 1. Find the candidate profile using the logged-in user's ID
    const candidateProfile = await CandidateProfile.findOne({
        where: {
            userId: req.user.id,
        },
    });

    if (!candidateProfile) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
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
        return res.status(STATUS_CODES.NOT_FOUND).json({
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

    return res.status(STATUS_CODES.OK).json({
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
        return res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: "Invalid Short ID" });
    }

    // 1. Find the candidate profile
    const candidateProfile = await CandidateProfile.findOne({
        where: {
            userId: req.user.id,
        },
    });

    if (!candidateProfile) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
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
        return res.status(STATUS_CODES.NOT_FOUND).json({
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

    return res.status(STATUS_CODES.OK).json({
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
    const shortId = parsePositiveId(req.params.shortId);
    const { comment, parentCommentId: rawParentCommentId } = req.body;
    let parentCommentId =
        rawParentCommentId === undefined || rawParentCommentId === null
            ? null
            : parsePositiveId(rawParentCommentId);
    let threadRootId = null;
    const actor = await getShortActor(req);

    if (!shortId || (rawParentCommentId != null && !parentCommentId)) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Invalid Short or parent comment ID",
        });
    }
    if (!actor) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: `${req.user.role} profile not found`,
        });
    }
    if (typeof comment !== "string" || !comment.trim()) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Comment cannot be empty" });
    }
    if (comment.trim().length > 2000) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Comment cannot exceed 2000 characters",
        });
    }

    const short = await Short.findOne({
        where: { id: shortId, status: "PUBLISHED" },
        attributes: ["id"],
    });
    if (!short) {
        return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Short not found" });
    }
    if (parentCommentId) {
        const parentComment = await ShortComment.findOne({
            where: { id: parentCommentId, shortId: short.id },
            attributes: ["id", "parentCommentId", "threadRootId"],
        });
        if (!parentComment) {
            return res.status(STATUS_CODES.NOT_FOUND).json({
                success: false,
                message: "Parent comment not found on this Short",
            });
        }
        threadRootId =
            parentComment.threadRootId ||
            parentComment.parentCommentId ||
            parentComment.id;
    }

    const newComment = await ShortComment.create({
        shortId: short.id,
        candidateId: actor.candidateId,
        recruiterId: actor.recruiterId,
        parentCommentId,
        threadRootId,
        comment: comment.trim(),
    });
    const savedComment = await ShortComment.findByPk(newComment.id, {
        include: [
            ...getShortCommentAuthorInclude(),
            getShortCommentParentInclude(),
        ],
    });
    const [commentWithEngagement] = await addCommentEngagementData(
        [savedComment],
        actor
    );

    return res.status(STATUS_CODES.CREATED).json({
        success: true,
        message: parentCommentId ? "Reply added successfully" : "Comment added successfully",
        data: { comment: commentWithEngagement },
    });
});

export const getShortComments = asyncHandler(async (req, res) => {
    const shortId = parsePositiveId(req.params.shortId);
    if (!shortId) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Invalid Short ID" });
    }

    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const limit = req.query.limit === undefined ? 20 : Number(req.query.limit);
    if (
        !Number.isInteger(page) ||
        page < 1 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 50
    ) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Invalid pagination values",
        });
    }

    const actor = await getShortActor(req);
    if (!actor) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: `${req.user.role} profile not found`,
        });
    }
    const short = await Short.findOne({
        where: { id: shortId, status: "PUBLISHED" },
        attributes: ["id"],
    });
    if (!short) {
        return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Short not found" });
    }

    const { count, rows: comments } = await ShortComment.findAndCountAll({
        where: { shortId: short.id, parentCommentId: null },
        include: [
            ...getShortCommentAuthorInclude(),
            getShortCommentRepliesInclude(),
        ],
        order: [["createdAt", "DESC"], ["id", "DESC"]],
        limit,
        offset: (page - 1) * limit,
        distinct: true,
    });
    const totalComments = await ShortComment.count({
        where: { shortId: short.id },
    });
    const totalPages = Math.ceil(count / limit);
    const commentsWithEngagement = await addCommentEngagementData(comments, actor);

    return res.status(STATUS_CODES.OK).json({
        success: true,
        message: "Comments fetched successfully",
        data: {
            comments: commentsWithEngagement,
            pagination: {
                currentPage: page,
                limit,
                totalComments,
                totalRootComments: count,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        },
    });
});

export const getShortCommentReplies = asyncHandler(async (req, res) => {
    const shortId = parsePositiveId(req.params.shortId);
    const commentId = parsePositiveId(req.params.commentId);
    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const limit = req.query.limit === undefined ? 3 : Number(req.query.limit);

    if (!shortId || !commentId) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Invalid Short or comment ID",
        });
    }
    if (
        !Number.isInteger(page) ||
        page < 1 ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 50
    ) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Invalid pagination values",
        });
    }

    const actor = await getShortActor(req);
    if (!actor) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: `${req.user.role} profile not found`,
        });
    }

    const short = await Short.findOne({
        where: { id: shortId, status: "PUBLISHED" },
        attributes: ["id"],
    });
    if (!short) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: "Short not found",
        });
    }
    const parentComment = await ShortComment.findOne({
        where: { id: commentId, shortId: short.id },
        attributes: ["id"],
    });
    if (!parentComment) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: "Comment not found on this Short",
        });
    }

    const { count, rows } = await ShortComment.findAndCountAll({
        where: { shortId: short.id, parentCommentId: parentComment.id },
        include: [
            ...getShortCommentAuthorInclude(),
            getShortCommentParentInclude(),
        ],
        order: [["createdAt", "ASC"], ["id", "ASC"]],
        limit,
        offset: (page - 1) * limit,
        distinct: true,
    });
    const totalPages = Math.ceil(count / limit);
    const replies = await addCommentEngagementData(rows, actor);

    return res.status(STATUS_CODES.OK).json({
        success: true,
        message: "Replies fetched successfully",
        data: {
            replies,
            pagination: {
                currentPage: page,
                limit,
                totalReplies: count,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1,
            },
        },
    });
});

export const likeShortComment = asyncHandler(async (req, res) => {
    const shortId = parsePositiveId(req.params.shortId);
    const commentId = parsePositiveId(req.params.commentId);
    const actor = await getShortActor(req);
    if (!shortId || !commentId) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Invalid Short or comment ID",
        });
    }
    if (!actor) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: `${req.user.role} profile not found`,
        });
    }
    const comment = await ShortComment.findOne({
        where: { id: commentId, shortId },
        attributes: ["id"],
        include: [{
            model: Short,
            as: "short",
            attributes: ["id"],
            where: { status: "PUBLISHED" },
            required: true,
        }],
    });
    if (!comment) {
        return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Comment not found" });
    }

    await ShortCommentLike.findOrCreate({
        where: { commentId, ...actor },
        defaults: { commentId, ...actor },
    });
    const likeCount = await ShortCommentLike.count({ where: { commentId } });
    return res.status(STATUS_CODES.OK).json({
        success: true,
        message: "Comment liked successfully",
        data: { commentId, liked: true, likeCount },
    });
});

export const unlikeShortComment = asyncHandler(async (req, res) => {
    const shortId = parsePositiveId(req.params.shortId);
    const commentId = parsePositiveId(req.params.commentId);
    const actor = await getShortActor(req);
    if (!shortId || !commentId) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Invalid Short or comment ID",
        });
    }
    if (!actor) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: `${req.user.role} profile not found`,
        });
    }
    const comment = await ShortComment.findOne({
        where: { id: commentId, shortId },
        attributes: ["id"],
        include: [{
            model: Short,
            as: "short",
            attributes: ["id"],
            where: { status: "PUBLISHED" },
            required: true,
        }],
    });
    if (!comment) {
        return res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: "Comment not found" });
    }

    await ShortCommentLike.destroy({ where: { commentId, ...actor } });
    const likeCount = await ShortCommentLike.count({ where: { commentId } });
    return res.status(STATUS_CODES.OK).json({
        success: true,
        message: "Comment unliked successfully",
        data: { commentId, liked: false, likeCount },
    });
});

export const updateShortComment = asyncHandler(async (req, res) => {
    const shortId = parsePositiveId(req.params.shortId);
    const commentId = parsePositiveId(req.params.commentId);
    const { comment } = req.body;
    const actor = await getShortActor(req);
    if (!shortId || !commentId) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Invalid Short or comment ID",
        });
    }
    if (!actor) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: `${req.user.role} profile not found`,
        });
    }
    if (typeof comment !== "string" || !comment.trim()) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: "Comment cannot be empty" });
    }
    if (comment.trim().length > 2000) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Comment cannot exceed 2000 characters",
        });
    }

    const existingComment = await ShortComment.findOne({
        where: { id: commentId, shortId, ...actor },
    });
    if (!existingComment) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: "Comment not found or you are not authorized to edit it",
        });
    }
    await existingComment.update({ comment: comment.trim() });
    const updatedComment = await ShortComment.findByPk(commentId, {
        include: [
            ...getShortCommentAuthorInclude(),
            getShortCommentParentInclude(),
        ],
    });
    const [commentWithEngagement] = await addCommentEngagementData(
        [updatedComment],
        actor
    );

    return res.status(STATUS_CODES.OK).json({
        success: true,
        message: "Comment updated successfully",
        data: { comment: commentWithEngagement },
    });
});

export const deleteShortComment = asyncHandler(async (req, res) => {
    const shortId = parsePositiveId(req.params.shortId);
    const commentId = parsePositiveId(req.params.commentId);
    const actor = await getShortActor(req);
    if (!shortId || !commentId) {
        return res.status(STATUS_CODES.BAD_REQUEST).json({
            success: false,
            message: "Invalid Short or comment ID",
        });
    }
    if (!actor) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: `${req.user.role} profile not found`,
        });
    }
    const existingComment = await ShortComment.findOne({
        where: { id: commentId, shortId, ...actor },
    });
    if (!existingComment) {
        return res.status(STATUS_CODES.NOT_FOUND).json({
            success: false,
            message: "Comment not found or you are not authorized to delete it",
        });
    }

    await existingComment.destroy();
    return res.status(STATUS_CODES.OK).json({
        success: true,
        message: "Comment deleted successfully",
    });
});

