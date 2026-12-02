"use strict";

const { DataTypes } = require("sequelize");

module.exports = {
    async up(queryInterface) {
        await queryInterface.changeColumn("chat_conversations", "application_id", {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: { model: "applications", key: "id" },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
        });
        await queryInterface.addColumn("chat_conversations", "job_id", {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: { model: "jobs", key: "id" },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
        });
        await queryInterface.addColumn("chat_conversations", "type", {
            type: DataTypes.ENUM("DIRECT", "JOB_GROUP"),
            allowNull: false,
            defaultValue: "DIRECT",
        });
        await queryInterface.addIndex("chat_conversations", ["job_id"], {
            unique: true,
            name: "chat_conversations_job_id_unique",
        });

        await queryInterface.createTable("chat_conversation_members", {
            id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
            conversation_id: {
                type: DataTypes.INTEGER, allowNull: false,
                references: { model: "chat_conversations", key: "id" },
                onUpdate: "CASCADE", onDelete: "CASCADE",
            },
            user_id: {
                type: DataTypes.INTEGER, allowNull: false,
                references: { model: "users", key: "id" },
                onUpdate: "CASCADE", onDelete: "CASCADE",
            },
            application_id: {
                type: DataTypes.INTEGER, allowNull: true,
                references: { model: "applications", key: "id" },
                onUpdate: "CASCADE", onDelete: "SET NULL",
            },
            role: { type: DataTypes.ENUM("RECRUITER", "CANDIDATE"), allowNull: false },
            joined_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
            created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
            updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
        });
        await queryInterface.addIndex("chat_conversation_members", ["conversation_id", "user_id"], {
            unique: true, name: "chat_conversation_members_conversation_user_unique",
        });
        await queryInterface.addIndex("chat_conversation_members", ["application_id"]);
    },

    async down(queryInterface) {
        await queryInterface.dropTable("chat_conversation_members");
        await queryInterface.removeIndex("chat_conversations", "chat_conversations_job_id_unique");
        await queryInterface.removeColumn("chat_conversations", "type");
        await queryInterface.removeColumn("chat_conversations", "job_id");
        await queryInterface.changeColumn("chat_conversations", "application_id", {
            type: DataTypes.INTEGER, allowNull: false,
            references: { model: "applications", key: "id" },
            onUpdate: "CASCADE", onDelete: "CASCADE",
        });
    },
};
