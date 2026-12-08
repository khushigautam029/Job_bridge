"use strict";

module.exports = {
    async up(queryInterface) {
        await queryInterface.sequelize.query(
            "ALTER TABLE `short_comments` MODIFY COLUMN `candidate_id` INTEGER NULL"
        );

        const foreignKeys =
            await queryInterface.getForeignKeyReferencesForTable("short_comments");
        const candidateForeignKeys = foreignKeys.filter(
            (foreignKey) => foreignKey.columnName === "candidate_id"
        );

        for (const foreignKey of candidateForeignKeys.slice(1)) {
            await queryInterface.removeConstraint(
                "short_comments",
                foreignKey.constraintName
            );
        }
    },

    async down() {},
};
