import { MigrationInterface, QueryRunner } from "typeorm";

export class AddNicknameFields1765432039188 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Add game_nickname to users table
        await queryRunner.query(`
            ALTER TABLE users
            ADD COLUMN game_nickname VARCHAR(50) NULL
        `);

        // Add nickname to game_participations table
        await queryRunner.query(`
            ALTER TABLE game_participations
            ADD COLUMN nickname VARCHAR(50) NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Remove nickname from game_participations
        await queryRunner.query(`
            ALTER TABLE game_participations
            DROP COLUMN nickname
        `);

        // Remove game_nickname from users
        await queryRunner.query(`
            ALTER TABLE users
            DROP COLUMN game_nickname
        `);
    }

}
