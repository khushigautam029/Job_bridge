
import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ChatMessage = sequelize.define(
    "ChatMessage",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true,
        },

        conversationId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: "conversation_id",
        },

        senderId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: "sender_id",
        },

        message: {
            type: DataTypes.TEXT,
            allowNull: false,
        },

        isRead: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
            field: "is_read",
        },

        readAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: "read_at",
        },
    },
    {
        tableName: "chat_messages",
        timestamps: true,
        underscored: true,
    }
);

export default ChatMessage;