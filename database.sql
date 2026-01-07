-- Create database
CREATE DATABASE IF NOT EXISTS `90plus_football` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `90plus_football`;

-- Users table (for admin)
CREATE TABLE `users` (
    `id` INT PRIMARY KEY AUTO_INCREMENT,
    `username` VARCHAR(50) NOT NULL UNIQUE,
    `email` VARCHAR(100) NOT NULL UNIQUE,
    `password` VARCHAR(255) NOT NULL,
    `role` ENUM('admin', 'editor', 'viewer') DEFAULT 'viewer',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Leagues table
CREATE TABLE `leagues` (
    `id` INT PRIMARY KEY AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `name_en` VARCHAR(100),
    `logo` VARCHAR(255),
    `country` VARCHAR(50),
    `continent` VARCHAR(50),
    `type` ENUM('league', 'cup', 'international') DEFAULT 'league',
    `status` ENUM('active', 'upcoming', 'finished') DEFAULT 'active',
    `season` VARCHAR(20),
    `teams_count` INT DEFAULT 0,
    `matches_count` INT DEFAULT 0,
    `current_round` INT DEFAULT 1,
    `total_rounds` INT DEFAULT 38,
    `champion_id` INT,
    `founded` YEAR,
    `description` TEXT,
    `is_featured` BOOLEAN DEFAULT FALSE,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_status` (`status`),
    INDEX `idx_type` (`type`),
    INDEX `idx_featured` (`is_featured`)
);

-- Teams table
CREATE TABLE `teams` (
    `id` INT PRIMARY KEY AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `name_en` VARCHAR(100),
    `logo` VARCHAR(255),
    `country` VARCHAR(50),
    `city` VARCHAR(50),
    `founded` YEAR,
    `stadium` VARCHAR(100),
    `stadium_capacity` INT,
    `coach` VARCHAR(100),
    `league_id` INT,
    `type` ENUM('club', 'national') DEFAULT 'club',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`league_id`) REFERENCES `leagues`(`id`) ON DELETE SET NULL,
    INDEX `idx_league` (`league_id`),
    INDEX `idx_country` (`country`)
);

-- Matches table
CREATE TABLE `matches` (
    `id` INT PRIMARY KEY AUTO_INCREMENT,
    `league_id` INT NOT NULL,
    `home_team_id` INT NOT NULL,
    `away_team_id` INT NOT NULL,
    `home_score` INT,
    `away_score` INT,
    `status` ENUM('upcoming', 'live', 'finished', 'postponed', 'cancelled') DEFAULT 'upcoming',
    `match_date` DATETIME NOT NULL,
    `match_time` TIME,
    `stadium` VARCHAR(100),
    `referee` VARCHAR(100),
    `attendance` INT,
    `round` INT,
    `season` VARCHAR(20),
    `minute` VARCHAR(10),
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`league_id`) REFERENCES `leagues`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`home_team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`away_team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
    INDEX `idx_league` (`league_id`),
    INDEX `idx_date` (`match_date`),
    INDEX `idx_status` (`status`)
);

-- Standings table
CREATE TABLE `standings` (
    `id` INT PRIMARY KEY AUTO_INCREMENT,
    `league_id` INT NOT NULL,
    `team_id` INT NOT NULL,
    `season` VARCHAR(20) NOT NULL,
    `position` INT NOT NULL,
    `played` INT DEFAULT 0,
    `won` INT DEFAULT 0,
    `drawn` INT DEFAULT 0,
    `lost` INT DEFAULT 0,
    `goals_for` INT DEFAULT 0,
    `goals_against` INT DEFAULT 0,
    `goal_difference` INT DEFAULT 0,
    `points` INT DEFAULT 0,
    `form` VARCHAR(10),
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`league_id`) REFERENCES `leagues`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
    UNIQUE KEY `unique_league_team_season` (`league_id`, `team_id`, `season`),
    INDEX `idx_league_season` (`league_id`, `season`)
);

-- Match events table
CREATE TABLE `match_events` (
    `id` INT PRIMARY KEY AUTO_INCREMENT,
    `match_id` INT NOT NULL,
    `team_id` INT NOT NULL,
    `player_name` VARCHAR(100),
    `minute` INT,
    `type` ENUM('goal', 'yellow_card', 'red_card', 'substitution', 'penalty', 'own_goal'),
    `description` VARCHAR(255),
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`match_id`) REFERENCES `matches`(`id`) ON DELETE CASCADE,
    FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
    INDEX `idx_match` (`match_id`)
);

-- Insert default admin user (password: admin123)
INSERT INTO `users` (`username`, `email`, `password`, `role`) VALUES
('admin', 'admin@90plus.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin');

-- Insert major leagues
INSERT INTO `leagues` (`name`, `name_en`, `country`, `type`, `is_featured`) VALUES
('الدوري الإنجليزي الممتاز', 'Premier League', 'England', 'league', 1),
('الدوري الإسباني', 'La Liga', 'Spain', 'league', 1),
('الدوري الإيطالي', 'Serie A', 'Italy', 'league', 1),
('الدوري الألماني', 'Bundesliga', 'Germany', 'league', 1),
('الدوري الفرنسي', 'Ligue 1', 'France', 'league', 1),
('دوري أبطال أوروبا', 'UEFA Champions League', 'Europe', 'international', 1),
('الدوري الأوروبي', 'UEFA Europa League', 'Europe', 'international', 1),
('كأس العالم', 'FIFA World Cup', 'World', 'international', 1),
('الدوري المصري الممتاز', 'Egyptian Premier League', 'Egypt', 'league', 1),
('كأس أمم أفريقيا', 'Africa Cup of Nations', 'Africa', 'international', 1);