"use strict";

const { DataTypes } = require("sequelize");

module.exports = {
    async up(queryInterface) {
        await queryInterface.changeColumn("chat_messages", "message", {
            type: DataTypes.TEXT,
            allowNull: true,
        });
        await queryInterface.addColumn("chat_messages", "attachment_path", {
            type: DataTypes.STRING(255),
            allowNull: true,
        });
        await queryInterface.addColumn("chat_messages", "attachment_name", {
            type: DataTypes.STRING(255),
            allowNull: true,
        });
        await queryInterface.addColumn("chat_messages", "attachment_mime_type", {
            type: DataTypes.STRING(150),
            allowNull: true,
        });
        await queryInterface.addColumn("chat_messages", "attachment_size", {
            type: DataTypes.INTEGER.UNSIGNED,
            allowNull: true,
        });
    },

    async down(queryInterface) {
        await queryInterface.sequelize.query(
            "UPDATE chat_messages SET message = '' WHERE message IS NULL"
        );
        await queryInterface.removeColumn("chat_messages", "attachment_size");
        await queryInterface.removeColumn("chat_messages", "attachment_mime_type");
        await queryInterface.removeColumn("chat_messages", "attachment_name");
        await queryInterface.removeColumn("chat_messages", "attachment_path");
        await queryInterface.changeColumn("chat_messages", "message", {
            type: DataTypes.TEXT,
            allowNull: false,
        });
    },
};
