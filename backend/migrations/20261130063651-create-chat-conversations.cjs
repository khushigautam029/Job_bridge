
"use strict";

const { DataTypes } = require("sequelize");

module.exports = {
    async up(queryInterface) {
        await queryInterface.createTable("chat_conversations", {
            id: {
                type: DataTypes.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
            },

            application_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                unique: true,
                references: {
                    model: "applications",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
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

            approved_at: {
                type: DataTypes.DATE,
                allowNull: true,
            },

            created_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },

            updated_at: {
                type: DataTypes.DATE,
                allowNull: false,
                defaultValue: DataTypes.NOW,
            },
        });

        await queryInterface.addIndex(
            "chat_conversations",
            ["status"]
        );
    },

    async down(queryInterface) {
        await queryInterface.dropTable("chat_conversations");
    },
};
