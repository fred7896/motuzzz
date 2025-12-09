-- Migration: Add max_attempts to games table
-- Date: 2025-12-09

-- Add max_attempts column to games table
ALTER TABLE `games`
ADD COLUMN `max_attempts` INT DEFAULT 6 AFTER `word_count`;

-- Update existing games to have max_attempts = 6
UPDATE `games` SET `max_attempts` = 6 WHERE `max_attempts` IS NULL;
