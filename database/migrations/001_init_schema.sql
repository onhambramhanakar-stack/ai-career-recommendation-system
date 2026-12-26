CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_profiles (
  user_id BIGINT PRIMARY KEY,
  program VARCHAR(64) NULL,
  institution_type VARCHAR(80) NULL,
  current_semester TINYINT NULL,
  grading_scale ENUM('CGPA_10', 'CGPA_4', 'PERCENTAGE', 'LETTER_GRADE', 'NOT_ASSESSED') NOT NULL DEFAULT 'NOT_ASSESSED',
  academic_score_raw VARCHAR(32) NULL,
  academic_score_normalized DECIMAL(5,2) NULL,
  preferred_subjects_json LONGTEXT NULL,
  self_reported_skills_json LONGTEXT NULL,
  interests_json LONGTEXT NULL,
  abilities_json LONGTEXT NULL,
  achievements TEXT NULL,
  career_goals_json LONGTEXT NULL,
  goal_statement TEXT NULL,
  target_career_slug VARCHAR(100) NULL,
  draft_step TINYINT NOT NULL DEFAULT 1,
  is_profile_complete TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS skills (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  category ENUM('technical', 'soft', 'analytical') NOT NULL DEFAULT 'technical',
  description TEXT NULL,
  max_level TINYINT NOT NULL DEFAULT 4
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_skills (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  skill_id BIGINT NOT NULL,
  self_reported_level TINYINT NULL,
  demonstrated_level TINYINT NULL,
  evidence_source VARCHAR(120) NULL,
  last_assessed_at TIMESTAMP NULL,
  UNIQUE KEY uq_user_skill (user_id, skill_id),
  CONSTRAINT fk_student_skill_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_student_skill_ref FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS careers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(120) NOT NULL,
  short_tagline VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  aptitude_weights_json LONGTEXT NOT NULL,
  interest_tags_json LONGTEXT NOT NULL,
  preferred_subjects_json LONGTEXT NOT NULL,
  goal_tags_json LONGTEXT NOT NULL,
  strongest_signal_copy TEXT NULL,
  catalog_version INT NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS career_skill_targets (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  career_id BIGINT NOT NULL,
  skill_id BIGINT NOT NULL,
  target_level TINYINT NOT NULL,
  importance_weight DECIMAL(5,2) NOT NULL DEFAULT 1.00,
  UNIQUE KEY uq_career_skill (career_id, skill_id),
  CONSTRAINT fk_cst_career FOREIGN KEY (career_id) REFERENCES careers(id) ON DELETE CASCADE,
  CONSTRAINT fk_cst_skill FOREIGN KEY (skill_id) REFERENCES skills(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
