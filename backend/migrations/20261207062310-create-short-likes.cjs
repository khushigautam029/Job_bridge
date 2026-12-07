
"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("short_likes", {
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

        // Prevent the same candidate from liking a short more than once.
        await queryInterface.addConstraint("short_likes", {
            fields: ["short_id", "candidate_id"],
            type: "unique",
            name: "unique_short_candidate_like",
        });

        await queryInterface.addIndex("short_likes", ["candidate_id"]);
    },

    async down(queryInterface) {
        await queryInterface.dropTable("short_likes");
    },
};
