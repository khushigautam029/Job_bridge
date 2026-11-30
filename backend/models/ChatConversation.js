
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
            allowNull: false,
            unique: true,
            field: "application_id",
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
