-- 004: Guided journey — one-question profile answers, session skips, traceable
-- evidence, "Not interested" feedback, chart stimuli and stored ranking history.

ALTER TABLE skills
  ADD COLUMN short_label VARCHAR(80) NULL;

ALTER TABLE careers
  ADD COLUMN everyday_work_json LONGTEXT NULL,
  ADD COLUMN preference_phrase VARCHAR(120) NULL;

ALTER TABLE questions
  ADD COLUMN item_group VARCHAR(40) NULL,
  ADD COLUMN stimulus_json LONGTEXT NULL,
  ADD UNIQUE KEY uq_question_order (assessment_id, sort_order);

ALTER TABLE student_skills
  ADD COLUMN source_attempt_id BIGINT NULL;

-- One row per answered profile question. No row = unknown (never stored as zero).
CREATE TABLE IF NOT EXISTS profile_answers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  question_key VARCHAR(100) NOT NULL,
  value_json LONGTEXT NOT NULL,
  session_id VARCHAR(64) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_profile_answer (user_id, question_key),
  CONSTRAINT fk_pa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- "Skip for now" is remembered only for the current sign-in session.
CREATE TABLE IF NOT EXISTS question_skips (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  session_id VARCHAR(64) NOT NULL,
  candidate_id VARCHAR(140) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_skip (user_id, session_id, candidate_id),
  CONSTRAINT fk_qs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- "Not interested" changes this student's displayed suggestions; can be undone.
-- Kept separate from counselor suitability labels (counselor_reviews).
CREATE TABLE IF NOT EXISTS career_feedback (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  career_slug VARCHAR(100) NOT NULL,
  feedback_type ENUM('not_interested') NOT NULL DEFAULT 'not_interested',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_career_feedback (user_id, career_slug, feedback_type),
  CONSTRAINT fk_cf_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE recommendation_runs
  ADD COLUMN snapshot_hash CHAR(64) NULL,
  ADD COLUMN config_version INT NULL,
  ADD COLUMN response_json LONGTEXT NULL,
  ADD COLUMN model_ranking_json LONGTEXT NULL,
  ADD COLUMN displayed_ranking_json LONGTEXT NULL,
  ADD COLUMN hidden_careers_json LONGTEXT NULL,
  ADD COLUMN tie_json LONGTEXT NULL,
  ADD COLUMN change_summary_json LONGTEXT NULL,
  ADD KEY idx_rec_user_hash (user_id, snapshot_hash);

ALTER TABLE recommendation_results
  ADD COLUMN career_id BIGINT NULL,
  ADD COLUMN model_rank_position INT NULL,
  ADD COLUMN hidden_by_feedback TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN reasons_json LONGTEXT NULL,
  ADD COLUMN evidence_ids_json LONGTEXT NULL,
  ADD COLUMN suggested_activity_id BIGINT NULL,
  ADD COLUMN details_json LONGTEXT NULL;
