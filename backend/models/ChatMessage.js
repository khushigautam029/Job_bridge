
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
            allowNull: true,
        },

        attachmentPath: {
            type: DataTypes.STRING(255),
            allowNull: true,
            field: "attachment_path",
        },

        attachmentName: {
            type: DataTypes.STRING(255),
            allowNull: true,
            field: "attachment_name",
        },

        attachmentMimeType: {
            type: DataTypes.STRING(150),
            allowNull: true,
            field: "attachment_mime_type",
        },

        attachmentSize: {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: true,
            field: "attachment_size",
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
