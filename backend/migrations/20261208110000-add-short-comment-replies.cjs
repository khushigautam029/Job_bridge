"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.query(
            "ALTER TABLE `short_comments` MODIFY COLUMN `candidate_id` INTEGER NULL"
        );

        await queryInterface.addColumn("short_comments", "recruiter_id", {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: {
                model: "recruiter_profiles",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
        });

        await queryInterface.addColumn("short_comments", "parent_comment_id", {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: {
                model: "short_comments",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
        });

        await queryInterface.addIndex("short_comments", ["recruiter_id"]);
        await queryInterface.addIndex("short_comments", ["parent_comment_id"]);

        await queryInterface.createTable("short_comment_likes", {
            id: {
                type: Sequelize.INTEGER,
                autoIncrement: true,
                primaryKey: true,
                allowNull: false,
            },
            comment_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: {
                    model: "short_comments",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },
            candidate_id: {
                type: Sequelize.INTEGER,
                allowNull: true,
                references: {
                    model: "candidate_profiles",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },
            recruiter_id: {
                type: Sequelize.INTEGER,
                allowNull: true,
                references: {
                    model: "recruiter_profiles",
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

        await queryInterface.addConstraint("short_comment_likes", {
            fields: ["comment_id", "candidate_id"],
            type: "unique",
            name: "unique_short_comment_candidate_like",
        });
        await queryInterface.addConstraint("short_comment_likes", {
            fields: ["comment_id", "recruiter_id"],
            type: "unique",
            name: "unique_short_comment_recruiter_like",
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable("short_comment_likes");
        await queryInterface.bulkDelete("short_comments", {
            candidate_id: null,
        });
        await queryInterface.removeIndex("short_comments", ["parent_comment_id"]);
        await queryInterface.removeIndex("short_comments", ["recruiter_id"]);
        await queryInterface.removeColumn("short_comments", "parent_comment_id");
        await queryInterface.removeColumn("short_comments", "recruiter_id");
        await queryInterface.sequelize.query(
            "ALTER TABLE `short_comments` MODIFY COLUMN `candidate_id` INTEGER NOT NULL"
        );
    },
};
