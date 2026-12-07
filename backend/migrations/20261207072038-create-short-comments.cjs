
"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("short_comments", {
            id: {
                type: Sequelize.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
            },

            short_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: {
                    model: "shorts",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },

            candidate_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: {
                    model: "candidate_profiles",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },

            comment: {
                type: Sequelize.TEXT,
                allowNull: false,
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

        // Index for fetching comments of a particular Short
        await queryInterface.addIndex(
            "short_comments",
            ["short_id"],
            {
                name: "idx_short_comments_short_id",
            }
        );

        // Index for fetching comments written by a candidate
        await queryInterface.addIndex(
            "short_comments",
            ["candidate_id"],
            {
                name: "idx_short_comments_candidate_id",
            }
        );
    },

    async down(queryInterface) {
        await queryInterface.dropTable("short_comments");
    },
};