"use strict";

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.addColumn("short_comments", "thread_root_id", {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: {
                model: "short_comments",
                key: "id",
            },
            onUpdate: "CASCADE",
            onDelete: "CASCADE",
        });

        await queryInterface.sequelize.query(
            "UPDATE `short_comments` SET `thread_root_id` = `parent_comment_id` WHERE `parent_comment_id` IS NOT NULL"
        );

        await queryInterface.addIndex("short_comments", ["thread_root_id"], {
            name: "idx_short_comments_thread_root_id",
        });
    },

    async down(queryInterface) {
        await queryInterface.removeIndex(
            "short_comments",
            "idx_short_comments_thread_root_id"
        );
        await queryInterface.removeColumn("short_comments", "thread_root_id");
    },
};
