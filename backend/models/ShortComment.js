
import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ShortComment = sequelize.define(
    "ShortComment",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },

        shortId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: "short_id",
        },

        candidateId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: "candidate_id",
        },

        recruiterId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: "recruiter_id",
        },

        parentCommentId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: "parent_comment_id",
        },

        threadRootId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: "thread_root_id",
        },

        comment: {
            type: DataTypes.TEXT,
            allowNull: false,
            validate: {
                notEmpty: {
                    msg: "Comment cannot be empty",
                },
            },
        },
    },
    {
        tableName: "short_comments",
        timestamps: true,
        underscored: true,
    }
);

export default ShortComment;