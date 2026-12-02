import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const ChatConversationMember = sequelize.define(
    "ChatConversationMember",
    {
        id: {
            type: DataTypes.INTEGER,
            autoIncrement: true,
            primaryKey: true
        },
        conversationId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: "conversation_id"
        },
        userId: {
            type: DataTypes.INTEGER,
            allowNull: false,
            field: "user_id"
        },
        applicationId: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: "application_id"
        },
        role: {
            type: DataTypes.ENUM("RECRUITER", "CANDIDATE"),
            allowNull: false
        },
        joinedAt: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
            field: "joined_at"
        },
    }, {
    tableName: "chat_conversation_members",
    timestamps: true,
    underscored: true,
    indexes: [
        { unique: true, fields: ["conversation_id", "user_id"] },
        { fields: ["application_id"] },
    ],
});

export default ChatConversationMember;
