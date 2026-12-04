
"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("shorts", {
            id: {
                type: Sequelize.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
            },

            recruiter_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: {
                    model: "recruiter_profiles",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },

            job_id: {
                type: Sequelize.INTEGER,
                allowNull: true,
                references: {
                    model: "jobs",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
            },

            caption: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            video_url: {
                type: Sequelize.STRING(1000),
                allowNull: false,
            },

            video_public_id: {
                type: Sequelize.STRING(255),
                allowNull: false,
            },

            thumbnail_url: {
                type: Sequelize.STRING(1000),
                allowNull: true,
            },

            thumbnail_public_id: {
                type: Sequelize.STRING(255),
                allowNull: true,
            },

            duration: {
                type: Sequelize.INTEGER,
                allowNull: true,
            },

            status: {
                type: Sequelize.ENUM(
                    "PENDING_UPLOAD",
                    "PROCESSING",
                    "PUBLISHED",
                    "REJECTED"
                ),
                allowNull: false,
                defaultValue: "PENDING_UPLOAD",
            },

            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
            },

            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
            },
        });

        await queryInterface.addIndex("shorts", ["recruiter_id"]);
        await queryInterface.addIndex("shorts", ["job_id"]);
        await queryInterface.addIndex("shorts", ["status"]);
        await queryInterface.addIndex("shorts", ["created_at"]);
    },

    async down(queryInterface) {
        await queryInterface.dropTable("shorts");
    },
};
