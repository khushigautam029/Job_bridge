"use strict";

module.exports = {
    async up(queryInterface) {
        // MySQL's earlier changeColumn migration added the foreign key but left
        // the NOT NULL attribute intact. Groups have no single application row.
        await queryInterface.sequelize.query(
            "ALTER TABLE `chat_conversations` MODIFY `application_id` INTEGER NULL"
        );
    },

    async down(queryInterface) {
        const [rows] = await queryInterface.sequelize.query(
            "SELECT COUNT(*) AS group_count FROM `chat_conversations` WHERE `application_id` IS NULL"
        );
        if (Number(rows[0]?.group_count || 0) > 0) {
            throw new Error("Cannot restore application_id NOT NULL while job group conversations exist.");
        }
        await queryInterface.sequelize.query(
            "ALTER TABLE `chat_conversations` MODIFY `application_id` INTEGER NOT NULL"
        );
    },
};
