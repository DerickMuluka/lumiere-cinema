-- =====================================================================
--  LUMIÈRE Cinema Reservation System — Full Schema (MySQL 8 / MariaDB 10.4+)
--  Run:  mysql -u cinema -pcinemapass cinema < server/sql/schema.sql
-- =====================================================================

CREATE DATABASE IF NOT EXISTS cinema CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cinema;

-- Drop in reverse dependency order so re-runs are clean
DROP TABLE IF EXISTS reservations;
DROP TABLE IF EXISTS seats;
DROP TABLE IF EXISTS showtimes;
DROP TABLE IF EXISTS auditoriums;
DROP TABLE IF EXISTS movies;

-- ---------------------------------------------------------------------
-- MOVIES
-- ---------------------------------------------------------------------
CREATE TABLE movies (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  synopsis TEXT NOT NULL,
  poster_url VARCHAR(500) NOT NULL,
  genre VARCHAR(120) NOT NULL,
  runtime_min INT NOT NULL,
  rating VARCHAR(10) NOT NULL,
  language VARCHAR(60) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- AUDITORIUMS
-- ---------------------------------------------------------------------
CREATE TABLE auditoriums (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  rows_count INT NOT NULL,
  cols_count INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- SHOWTIMES
-- ---------------------------------------------------------------------
CREATE TABLE showtimes (
  id INT PRIMARY KEY AUTO_INCREMENT,
  movie_id INT NOT NULL,
  auditorium_id INT NOT NULL,
  starts_at DATETIME NOT NULL,
  base_price DECIMAL(8,2) NOT NULL,
  INDEX idx_showtime_movie (movie_id),
  INDEX idx_showtime_start (starts_at),
  CONSTRAINT fk_showtime_movie FOREIGN KEY (movie_id)
    REFERENCES movies(id) ON DELETE CASCADE,
  CONSTRAINT fk_showtime_auditorium FOREIGN KEY (auditorium_id)
    REFERENCES auditoriums(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- SEATS
-- ---------------------------------------------------------------------
CREATE TABLE seats (
  id INT PRIMARY KEY AUTO_INCREMENT,
  auditorium_id INT NOT NULL,
  row_label CHAR(2) NOT NULL,
  col_num INT NOT NULL,
  seat_type ENUM('standard','premium','recliner') NOT NULL DEFAULT 'standard',
  UNIQUE KEY uq_seat (auditorium_id, row_label, col_num),
  CONSTRAINT fk_seat_auditorium FOREIGN KEY (auditorium_id)
    REFERENCES auditoriums(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- RESERVATIONS
--   NOTE: No composite unique key on (showtime_id, seat_id, status).
--   Correctness is enforced by SELECT ... FOR UPDATE inside the
--   transaction in src/routes/reservations.ts. A partial unique index
--   is impossible to express in MySQL/MariaDB, and a full unique key
--   here would break re-booking after expiry + would allow
--   held-vs-confirmed collisions anyway. This is a NON-UNIQUE index
--   purely for query performance.
-- ---------------------------------------------------------------------
CREATE TABLE reservations (
  id INT PRIMARY KEY AUTO_INCREMENT,
  showtime_id INT NOT NULL,
  seat_id INT NOT NULL,
  user_name VARCHAR(120) NOT NULL,
  user_email VARCHAR(200) NOT NULL,
  status ENUM('held','confirmed','expired') NOT NULL DEFAULT 'held',
  hold_token CHAR(36) NOT NULL,
  held_until DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_showtime_seat (showtime_id, seat_id),
  INDEX idx_hold_token (hold_token),
  INDEX idx_held_until (held_until),
  INDEX idx_status_until (status, held_until),
  CONSTRAINT fk_res_showtime FOREIGN KEY (showtime_id)
    REFERENCES showtimes(id) ON DELETE CASCADE,
  CONSTRAINT fk_res_seat FOREIGN KEY (seat_id)
    REFERENCES seats(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- SEED DATA
-- =====================================================================

INSERT INTO movies (id, title, synopsis, poster_url, genre, runtime_min, rating, language) VALUES
(1, 'Solaris Horizon',
 'A deep-space cartographer chases a dying star that speaks back in her mother''s voice. A meditative voyage across silence and memory.',
 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=800&q=80',
 'Sci-Fi / Drama', 128, 'PG-13', 'English'),
(2, 'The Vermilion Hour',
 'On the last night of a Kyoto tea house, a retired assassin and a novice poet trade secrets over seven cups. Told in real time.',
 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&q=80',
 'Thriller', 112, 'R', 'Japanese'),
(3, 'Paper Lighthouses',
 'Two lighthouse keepers on opposite coasts exchange letters for thirty years without ever meeting. An animated elegy.',
 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&q=80',
 'Animation / Romance', 96, 'PG', 'English'),
(4, 'Static Bloom',
 'A teenage radio pirate broadcasts unlicensed frequencies across a flooded city and accidentally summons the ghost of a drowned DJ.',
 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800&q=80',
 'Indie / Fantasy', 104, 'PG-13', 'English');

INSERT INTO auditoriums (id, name, rows_count, cols_count) VALUES
(1, 'Salle Améthyste', 8, 12),
(2, 'Salle Orage',      6, 10);

-- Auditorium 1: rows A-H × 12 cols, rows D-F premium
INSERT INTO seats (auditorium_id, row_label, col_num, seat_type)
SELECT 1, CHAR(64 + r), c,
       CASE WHEN r BETWEEN 4 AND 6 THEN 'premium' ELSE 'standard' END
FROM (SELECT 1 r UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
      UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8) rt,
     (SELECT 1 c UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
      UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8
      UNION SELECT 9 UNION SELECT 10 UNION SELECT 11 UNION SELECT 12) ct;

-- Auditorium 2: rows A-F × 10 cols, rows 4-5 premium, row 6 recliner
INSERT INTO seats (auditorium_id, row_label, col_num, seat_type)
SELECT 2, CHAR(64 + r), c,
       CASE WHEN r = 6 THEN 'recliner'
            WHEN r BETWEEN 4 AND 5 THEN 'premium'
            ELSE 'standard' END
FROM (SELECT 1 r UNION SELECT 2 UNION SELECT 3
      UNION SELECT 4 UNION SELECT 5 UNION SELECT 6) rt,
     (SELECT 1 c UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
      UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8
      UNION SELECT 9 UNION SELECT 10) ct;

-- Showtimes: today & tomorrow (UTC). HOUR+MINUTE form is MariaDB-friendly.
INSERT INTO showtimes (movie_id, auditorium_id, starts_at, base_price) VALUES
(1, 1, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 14 HOUR), INTERVAL 30 MINUTE), 14.00),
(1, 1, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 18 HOUR), INTERVAL 15 MINUTE), 16.50),
(1, 2, DATE_ADD(CURDATE(), INTERVAL 21 HOUR),                              16.50),
(2, 2, DATE_ADD(CURDATE(), INTERVAL 15 HOUR),                              13.00),
(2, 1, DATE_ADD(CURDATE(), INTERVAL 20 HOUR),                              16.50),
(3, 2, DATE_ADD(CURDATE(), INTERVAL 13 HOUR),                              11.00),
(3, 1, DATE_ADD(CURDATE(), INTERVAL 17 HOUR),                              13.00),
(4, 2, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 19 HOUR), INTERVAL 30 MINUTE),15.00),
(4, 1, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 14 HOUR),    12.50),
(1, 2, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 19 HOUR),    16.50);