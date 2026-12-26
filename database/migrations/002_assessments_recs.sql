CREATE TABLE IF NOT EXISTS scoring_configs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  version INT NOT NULL,
  weights_json LONGTEXT NOT NULL,
  min_factors INT NOT NULL DEFAULT 3,
  min_coverage DECIMAL(4,2) NOT NULL DEFAULT 0.70,
  active_method ENUM('catalog_baseline', 'learned_demo') NOT NULL DEFAULT 'catalog_baseline',
  is_current TINYINT(1) NOT NULL DEFAULT 1,
  updated_by BIGINT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sc_admin FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assessments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(150) NOT NULL,
  assessment_type ENUM('aptitude', 'skill', 'interest') NOT NULL,
  description TEXT NULL,
  estimated_minutes INT NOT NULL DEFAULT 10,
  target_skill_slug VARCHAR(100) NULL,
  is_reassessment TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS questions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  assessment_id BIGINT NOT NULL,
  sort_order INT NOT NULL,
  domain_or_tag VARCHAR(100) NOT NULL,
  prompt TEXT NOT NULL,
  options_json LONGTEXT NOT NULL,
  correct_option_key VARCHAR(64) NULL,
  weight DECIMAL(5,2) NOT NULL DEFAULT 1.00,
  target_skill_slug VARCHAR(100) NULL,
  skill_level_awarded TINYINT NULL,
  explanation TEXT NULL,
  CONSTRAINT fk_q_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assessment_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  assessment_id BIGINT NOT NULL,
  status ENUM('in_progress', 'submitted') NOT NULL DEFAULT 'in_progress',
  idempotency_key VARCHAR(128) NULL,
  score_percent DECIMAL(5,2) NULL,
  domain_scores_json LONGTEXT NULL,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at TIMESTAMP NULL,
  UNIQUE KEY uq_attempt_idem (user_id, idempotency_key),
  KEY idx_attempt_user_assess (user_id, assessment_id, status),
  CONSTRAINT fk_aa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_aa_assessment FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attempt_answers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  attempt_id BIGINT NOT NULL,
  question_id BIGINT NOT NULL,
  selected_option_key VARCHAR(64) NULL,
  numeric_value DECIMAL(5,2) NULL,
  is_correct TINYINT(1) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_attempt_question (attempt_id, question_id),
  CONSTRAINT fk_ans_attempt FOREIGN KEY (attempt_id) REFERENCES assessment_attempts(id) ON DELETE CASCADE,
  CONSTRAINT fk_ans_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recommendation_runs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  active_method VARCHAR(64) NOT NULL,
  model_version VARCHAR(64) NOT NULL,
  catalog_version INT NOT NULL,
  status ENUM('ranked', 'insufficient_evidence') NOT NULL,
  top_career_slug VARCHAR(100) NULL,
  recommended_action_json LONGTEXT NULL,
  input_snapshot_json LONGTEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_rec_user_created (user_id, created_at),
  CONSTRAINT fk_rr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recommendation_results (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id BIGINT NOT NULL,
  career_slug VARCHAR(100) NOT NULL,
  rank_position INT NULL,
  fit_score DECIMAL(5,2) NULL,
  evidence_coverage DECIMAL(5,4) NOT NULL,
  is_provisional TINYINT(1) NOT NULL DEFAULT 1,
  eligible_for_ranking TINYINT(1) NOT NULL DEFAULT 0,
  explanation_summary TEXT NOT NULL,
  factors_json LONGTEXT NOT NULL,
  gaps_json LONGTEXT NOT NULL,
  raw_evidence_json LONGTEXT NOT NULL,
  KEY idx_res_run (run_id),
  CONSTRAINT fk_res_run FOREIGN KEY (run_id) REFERENCES recommendation_runs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
