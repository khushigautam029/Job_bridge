import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ShortCommentLike = sequelize.define(
    "ShortCommentLike",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },

        commentId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: "comment_id",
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
    },
    {
        tableName: "short_comment_likes",
        timestamps: true,
        underscored: true,
    }
);

export default ShortCommentLike;
