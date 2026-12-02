
import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ChatConversation = sequelize.define(
    "ChatConversation",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },

        applicationId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            unique: "chat_conversations_application_id_unique",
            field: "application_id",
        },

        jobId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            unique: "chat_conversations_job_id_unique",
            field: "job_id",
        },

        type: {
            type: DataTypes.ENUM("DIRECT", "JOB_GROUP"),
            allowNull: false,
            defaultValue: "DIRECT",
        },

        status: {
            type: DataTypes.ENUM(
                "PENDING",
                "ACCEPTED",
                "DECLINED",
                "CLOSED"
            ),
            allowNull: false,
            defaultValue: "PENDING",
        },

        approvedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: "approved_at",
        },
    },
    {
        tableName: "chat_conversations",
        timestamps: true,
        underscored: true,
    }
);

export default ChatConversation;
