import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1765473934691 implements MigrationInterface {
    name = 'InitialSchema1765473934691'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`chat_messages\` (\`id\` varchar(36) NOT NULL, \`game_id\` varchar(255) NOT NULL, \`user_id\` varchar(255) NOT NULL, \`message\` text NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_52d89390506ed998a56a73c04c\` (\`created_at\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`games\` (\`id\` varchar(36) NOT NULL, \`word\` varchar(10) NOT NULL, \`words\` json NULL, \`word_count\` int NOT NULL DEFAULT '1', \`max_attempts\` int NOT NULL DEFAULT '6', \`gameMode\` enum ('daily', 'quick', 'tournament') NOT NULL DEFAULT 'quick', \`is_private\` tinyint NOT NULL DEFAULT 0, \`room_code\` varchar(10) NULL, \`max_players\` int NOT NULL DEFAULT '100', \`created_by\` varchar(255) NULL, \`started_at\` timestamp NULL, \`ended_at\` timestamp NULL, \`status\` enum ('waiting', 'active', 'finished') NOT NULL DEFAULT 'waiting', \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`game_participations\` (\`id\` varchar(36) NOT NULL, \`game_id\` varchar(255) NOT NULL, \`user_id\` varchar(255) NOT NULL, \`attempts\` int NOT NULL DEFAULT '0', \`completion_time_seconds\` int NULL, \`found\` tinyint NOT NULL DEFAULT 0, \`score\` int NOT NULL DEFAULT '0', \`elo_change\` int NULL, \`rank\` int NULL, \`guesses\` json NOT NULL, \`current_word_index\` int NOT NULL DEFAULT '0', \`words_found\` int NOT NULL DEFAULT '0', \`is_eliminated\` tinyint NOT NULL DEFAULT 0, \`nickname\` varchar(50) NULL, \`joined_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`finished_at\` timestamp NULL, INDEX \`game_score_index\` (\`game_id\`, \`score\`), UNIQUE INDEX \`unique_user_game\` (\`user_id\`, \`game_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`friendships\` (\`id\` varchar(36) NOT NULL, \`user_id\` varchar(255) NOT NULL, \`friend_id\` varchar(255) NOT NULL, \`status\` enum ('pending', 'accepted', 'rejected') NOT NULL DEFAULT 'pending', \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_a8e4ede8e2df44f3f21f557d37\` (\`user_id\`, \`friend_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`achievements\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(100) NOT NULL, \`description\` text NOT NULL, \`icon_url\` varchar(500) NULL, \`condition_type\` varchar(50) NOT NULL, \`condition_value\` int NOT NULL, \`points\` int NOT NULL DEFAULT '0', PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`user_achievements\` (\`id\` varchar(36) NOT NULL, \`user_id\` varchar(255) NOT NULL, \`achievement_id\` varchar(255) NOT NULL, \`unlocked_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_a103993b75768d942744e4b3b4\` (\`user_id\`, \`achievement_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`leaderboards\` (\`id\` varchar(36) NOT NULL, \`user_id\` varchar(255) NOT NULL, \`leaderboard_type\` enum ('daily', 'weekly', 'monthly', 'all_time') NOT NULL, \`period_start\` date NULL, \`score\` int NOT NULL DEFAULT '0', \`rank\` int NOT NULL DEFAULT '0', \`games_played\` int NOT NULL DEFAULT '0', \`wins\` int NOT NULL DEFAULT '0', \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), INDEX \`IDX_ebe6f0ff71b0fc45a01aee5244\` (\`leaderboard_type\`, \`period_start\`, \`rank\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`users\` (\`id\` varchar(36) NOT NULL, \`email\` varchar(255) NOT NULL, \`username\` varchar(50) NOT NULL, \`password_hash\` varchar(255) NOT NULL, \`avatar_url\` varchar(500) NULL, \`elo_rating\` int NOT NULL DEFAULT '1000', \`game_nickname\` varchar(50) NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`last_login\` timestamp NULL, \`email_verified\` tinyint NOT NULL DEFAULT 0, \`reset_token\` varchar(255) NULL, \`reset_token_expiry\` timestamp NULL, UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), UNIQUE INDEX \`IDX_fe0bb3f6520ee0469504521e71\` (\`username\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`daily_words\` (\`id\` varchar(36) NOT NULL, \`word\` varchar(10) NOT NULL, \`date\` date NOT NULL, \`difficulty\` enum ('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium', \`play_count\` int NOT NULL DEFAULT '0', \`success_rate\` decimal(5,2) NULL, UNIQUE INDEX \`IDX_9b6ff304398a706b65a0798906\` (\`date\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`words\` (\`id\` int NOT NULL AUTO_INCREMENT, \`word\` varchar(10) NOT NULL, \`length\` int NOT NULL, \`difficulty\` int NOT NULL DEFAULT '5', \`frequency\` decimal(10,6) NULL, \`category\` varchar(50) NULL, \`is_offensive\` tinyint NOT NULL DEFAULT 0, \`is_valid_guess\` tinyint NOT NULL DEFAULT 1, \`is_valid_solution\` tinyint NOT NULL DEFAULT 1, INDEX \`IDX_4686918b361f101267c97305c8\` (\`is_valid_solution\`), INDEX \`IDX_a0693a210b71544203a8896cfe\` (\`difficulty\`), INDEX \`IDX_773695e0e57551aea8f24644f0\` (\`length\`), UNIQUE INDEX \`IDX_38a98e41b6be0f379166dc2b58\` (\`word\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`refresh_tokens\` (\`id\` varchar(36) NOT NULL, \`token\` varchar(500) NOT NULL, \`user_id\` varchar(255) NOT NULL, \`expires_at\` timestamp NOT NULL, \`is_revoked\` tinyint NOT NULL DEFAULT 0, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`userId\` varchar(36) NULL, UNIQUE INDEX \`IDX_4542dd2f38a61354a040ba9fd5\` (\`token\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` ADD CONSTRAINT \`FK_d6eda06262d97f1314453470837\` FOREIGN KEY (\`game_id\`) REFERENCES \`games\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` ADD CONSTRAINT \`FK_5588b6cea298cedec7063c0d33e\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`game_participations\` ADD CONSTRAINT \`FK_e15a43c904187a0cf0d4024bf4e\` FOREIGN KEY (\`game_id\`) REFERENCES \`games\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`game_participations\` ADD CONSTRAINT \`FK_93177276ffa7f9461b679a509d4\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`friendships\` ADD CONSTRAINT \`FK_c73eec6c7e7d5d1f2b3ce8b9002\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`friendships\` ADD CONSTRAINT \`FK_972c6bdd4bc18dda48b8aa4714c\` FOREIGN KEY (\`friend_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`user_achievements\` ADD CONSTRAINT \`FK_c755e3741cd46fc5ae3ef06592c\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`user_achievements\` ADD CONSTRAINT \`FK_36b4a912357ad1342b735d4d4c8\` FOREIGN KEY (\`achievement_id\`) REFERENCES \`achievements\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`leaderboards\` ADD CONSTRAINT \`FK_f9ead872f240d3cf23fb2d3fc5f\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`refresh_tokens\` ADD CONSTRAINT \`FK_610102b60fea1455310ccd299de\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`refresh_tokens\` DROP FOREIGN KEY \`FK_610102b60fea1455310ccd299de\``);
        await queryRunner.query(`ALTER TABLE \`leaderboards\` DROP FOREIGN KEY \`FK_f9ead872f240d3cf23fb2d3fc5f\``);
        await queryRunner.query(`ALTER TABLE \`user_achievements\` DROP FOREIGN KEY \`FK_36b4a912357ad1342b735d4d4c8\``);
        await queryRunner.query(`ALTER TABLE \`user_achievements\` DROP FOREIGN KEY \`FK_c755e3741cd46fc5ae3ef06592c\``);
        await queryRunner.query(`ALTER TABLE \`friendships\` DROP FOREIGN KEY \`FK_972c6bdd4bc18dda48b8aa4714c\``);
        await queryRunner.query(`ALTER TABLE \`friendships\` DROP FOREIGN KEY \`FK_c73eec6c7e7d5d1f2b3ce8b9002\``);
        await queryRunner.query(`ALTER TABLE \`game_participations\` DROP FOREIGN KEY \`FK_93177276ffa7f9461b679a509d4\``);
        await queryRunner.query(`ALTER TABLE \`game_participations\` DROP FOREIGN KEY \`FK_e15a43c904187a0cf0d4024bf4e\``);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` DROP FOREIGN KEY \`FK_5588b6cea298cedec7063c0d33e\``);
        await queryRunner.query(`ALTER TABLE \`chat_messages\` DROP FOREIGN KEY \`FK_d6eda06262d97f1314453470837\``);
        await queryRunner.query(`DROP INDEX \`IDX_4542dd2f38a61354a040ba9fd5\` ON \`refresh_tokens\``);
        await queryRunner.query(`DROP TABLE \`refresh_tokens\``);
        await queryRunner.query(`DROP INDEX \`IDX_38a98e41b6be0f379166dc2b58\` ON \`words\``);
        await queryRunner.query(`DROP INDEX \`IDX_773695e0e57551aea8f24644f0\` ON \`words\``);
        await queryRunner.query(`DROP INDEX \`IDX_a0693a210b71544203a8896cfe\` ON \`words\``);
        await queryRunner.query(`DROP INDEX \`IDX_4686918b361f101267c97305c8\` ON \`words\``);
        await queryRunner.query(`DROP TABLE \`words\``);
        await queryRunner.query(`DROP INDEX \`IDX_9b6ff304398a706b65a0798906\` ON \`daily_words\``);
        await queryRunner.query(`DROP TABLE \`daily_words\``);
        await queryRunner.query(`DROP INDEX \`IDX_fe0bb3f6520ee0469504521e71\` ON \`users\``);
        await queryRunner.query(`DROP INDEX \`IDX_97672ac88f789774dd47f7c8be\` ON \`users\``);
        await queryRunner.query(`DROP TABLE \`users\``);
        await queryRunner.query(`DROP INDEX \`IDX_ebe6f0ff71b0fc45a01aee5244\` ON \`leaderboards\``);
        await queryRunner.query(`DROP TABLE \`leaderboards\``);
        await queryRunner.query(`DROP INDEX \`IDX_a103993b75768d942744e4b3b4\` ON \`user_achievements\``);
        await queryRunner.query(`DROP TABLE \`user_achievements\``);
        await queryRunner.query(`DROP TABLE \`achievements\``);
        await queryRunner.query(`DROP INDEX \`IDX_a8e4ede8e2df44f3f21f557d37\` ON \`friendships\``);
        await queryRunner.query(`DROP TABLE \`friendships\``);
        await queryRunner.query(`DROP INDEX \`unique_user_game\` ON \`game_participations\``);
        await queryRunner.query(`DROP INDEX \`game_score_index\` ON \`game_participations\``);
        await queryRunner.query(`DROP TABLE \`game_participations\``);
        await queryRunner.query(`DROP TABLE \`games\``);
        await queryRunner.query(`DROP INDEX \`IDX_52d89390506ed998a56a73c04c\` ON \`chat_messages\``);
        await queryRunner.query(`DROP TABLE \`chat_messages\``);
    }

}
