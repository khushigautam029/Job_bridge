
import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Short = sequelize.define(
    "Short",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },

        recruiterId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: "recruiter_id",
        },

        jobId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: "job_id",
        },

        caption: {
            type: DataTypes.TEXT,
            allowNull: true,
        },

        videoUrl: {
            type: DataTypes.STRING(1000),
            allowNull: false,
            field: "video_url",
        },

        videoPublicId: {
            type: DataTypes.STRING(255),
            allowNull: false,
            field: "video_public_id",
        },

        thumbnailUrl: {
            type: DataTypes.STRING(1000),
            allowNull: true,
            field: "thumbnail_url",
        },

        thumbnailPublicId: {
            type: DataTypes.STRING(255),
            allowNull: true,
            field: "thumbnail_public_id",
        },

        duration: {
            type: DataTypes.INTEGER,
            allowNull: true,
            validate: {
                min: 1,
                max: 60,
                isInt: true,
            },
        },

        status: {
            type: DataTypes.ENUM(
                "PENDING_UPLOAD",
                "PROCESSING",
                "PUBLISHED",
                "REJECTED"
            ),
            allowNull: false,
            defaultValue: "PENDING_UPLOAD",
        },
    },
    {
        tableName: "shorts",
        timestamps: true,
        underscored: true,

        indexes: [
            { fields: ["recruiter_id"] },
            { fields: ["job_id"] },
            { fields: ["status"] },
            { fields: ["created_at"] },
        ],
    }
);

export default Short;
