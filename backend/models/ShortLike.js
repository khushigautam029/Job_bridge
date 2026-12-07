
import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ShortLike = sequelize.define(
    "ShortLike",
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
            allowNull: false,
            field: "candidate_id",
        },
    },
    {
        tableName: "short_likes",
        timestamps: true,
        underscored: true,
    }
);

export default ShortLike;
