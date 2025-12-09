-- Migration: Add multi-word support to games
-- Date: 2025-12-09

-- Add new columns to games table
ALTER TABLE `games`
ADD COLUMN `words` JSON NULL AFTER `word`,
ADD COLUMN `word_count` INT DEFAULT 1 AFTER `words`;

-- Add new columns to game_participations table
ALTER TABLE `game_participations`
ADD COLUMN `current_word_index` INT DEFAULT 0 AFTER `guesses`,
ADD COLUMN `words_found` INT DEFAULT 0 AFTER `current_word_index`,
ADD COLUMN `is_eliminated` BOOLEAN DEFAULT FALSE AFTER `words_found`;

-- Update existing games to have word_count = 1
UPDATE `games` SET `word_count` = 1 WHERE `word_count` IS NULL OR `word_count` = 0;
