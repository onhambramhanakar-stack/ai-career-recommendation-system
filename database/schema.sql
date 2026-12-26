-- Career Atlas — Complete MySQL / MariaDB Database Schema
-- Matches versioned migrations:
--   database/migrations/001_init_schema.sql
--   database/migrations/002_assessments_recs.sql
--   database/migrations/003_roadmap_admin.sql
--   database/migrations/004_guided_journey.sql
--   database/migrations/005_module_state.sql
--   database/migrations/005_practice_studio.sql

CREATE DATABASE IF NOT EXISTS career_atlas
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE career_atlas;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(64) PRIMARY KEY,
  applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- 1. Users, Profiles, Guided Answers, Skills & Career Catalog
-- ---------------------------------------------------------------------------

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
  guide_hidden TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

CREATE TABLE IF NOT EXISTS question_skips (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  session_id VARCHAR(64) NOT NULL,
  candidate_id VARCHAR(140) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_skip (user_id, session_id, candidate_id),
  CONSTRAINT fk_qs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

CREATE TABLE IF NOT EXISTS skills (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  short_label VARCHAR(80) NULL,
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
  source_attempt_id BIGINT NULL,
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
  everyday_work_json LONGTEXT NULL,
  preference_phrase VARCHAR(120) NULL,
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

-- ---------------------------------------------------------------------------
-- 2. Assessments, Scoring Configuration & Recommendation History
-- ---------------------------------------------------------------------------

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
  item_group VARCHAR(40) NULL,
  prompt TEXT NOT NULL,
  options_json LONGTEXT NOT NULL,
  stimulus_json LONGTEXT NULL,
  correct_option_key VARCHAR(64) NULL,
  weight DECIMAL(5,2) NOT NULL DEFAULT 1.00,
  target_skill_slug VARCHAR(100) NULL,
  skill_level_awarded TINYINT NULL,
  explanation TEXT NULL,
  UNIQUE KEY uq_question_order (assessment_id, sort_order),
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
  config_version INT NULL,
  status ENUM('ranked', 'insufficient_evidence') NOT NULL,
  top_career_slug VARCHAR(100) NULL,
  snapshot_hash CHAR(64) NULL,
  recommended_action_json LONGTEXT NULL,
  input_snapshot_json LONGTEXT NOT NULL,
  response_json LONGTEXT NULL,
  model_ranking_json LONGTEXT NULL,
  displayed_ranking_json LONGTEXT NULL,
  hidden_careers_json LONGTEXT NULL,
  tie_json LONGTEXT NULL,
  change_summary_json LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_rec_user_created (user_id, created_at),
  KEY idx_rec_user_hash (user_id, snapshot_hash),
  CONSTRAINT fk_rr_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recommendation_results (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id BIGINT NOT NULL,
  career_id BIGINT NULL,
  career_slug VARCHAR(100) NOT NULL,
  rank_position INT NULL,
  model_rank_position INT NULL,
  hidden_by_feedback TINYINT(1) NOT NULL DEFAULT 0,
  fit_score DECIMAL(5,2) NULL,
  evidence_coverage DECIMAL(5,4) NOT NULL,
  is_provisional TINYINT(1) NOT NULL DEFAULT 1,
  eligible_for_ranking TINYINT(1) NOT NULL DEFAULT 0,
  explanation_summary TEXT NOT NULL,
  factors_json LONGTEXT NOT NULL,
  gaps_json LONGTEXT NOT NULL,
  reasons_json LONGTEXT NULL,
  evidence_ids_json LONGTEXT NULL,
  suggested_activity_id BIGINT NULL,
  details_json LONGTEXT NULL,
  raw_evidence_json LONGTEXT NOT NULL,
  KEY idx_res_run (run_id),
  CONSTRAINT fk_res_run FOREIGN KEY (run_id) REFERENCES recommendation_runs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- 3. Learning Resources, Roadmaps, Completions, ML Reviews & Feedback
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS learning_resources (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  resource_type ENUM('course', 'certification', 'project', 'practice') NOT NULL,
  skill_slug VARCHAR(100) NOT NULL,
  prerequisites TEXT NOT NULL,
  effort_minutes INT NOT NULL,
  completion_condition TEXT NOT NULL,
  provider VARCHAR(120) NOT NULL,
  url_or_path VARCHAR(255) NOT NULL,
  is_offline_local TINYINT(1) NOT NULL DEFAULT 0,
  summary TEXT NOT NULL,
  KEY idx_res_skill (skill_slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roadmaps (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  career_slug VARCHAR(100) NOT NULL,
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_career_roadmap (user_id, career_slug),
  CONSTRAINT fk_rm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roadmap_milestones (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  roadmap_id BIGINT NOT NULL,
  sort_order INT NOT NULL,
  skill_slug VARCHAR(100) NOT NULL,
  resource_id BIGINT NULL,
  reassessment_slug VARCHAR(100) NULL,
  title VARCHAR(180) NOT NULL,
  instructions TEXT NOT NULL,
  prerequisites TEXT NOT NULL,
  effort_minutes INT NOT NULL,
  completion_condition TEXT NOT NULL,
  exercise_slug VARCHAR(100) NULL,
  current_level_at_creation TINYINT NULL,
  target_level TINYINT NOT NULL,
  CONSTRAINT fk_rmm_roadmap FOREIGN KEY (roadmap_id) REFERENCES roadmaps(id) ON DELETE CASCADE,
  CONSTRAINT fk_rmm_resource FOREIGN KEY (resource_id) REFERENCES learning_resources(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS milestone_completions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  milestone_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  idempotency_key VARCHAR(128) NULL,
  notes TEXT NULL,
  completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_milestone_user (milestone_id, user_id),
  CONSTRAINT fk_mc_milestone FOREIGN KEY (milestone_id) REFERENCES roadmap_milestones(id) ON DELETE CASCADE,
  CONSTRAINT fk_mc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS counselor_reviews (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  anonymous_student_id VARCHAR(64) NOT NULL,
  career_slug VARCHAR(100) NOT NULL,
  feature_snapshot_date DATE NOT NULL,
  skills_score DECIMAL(5,2) NULL,
  aptitude_score DECIMAL(5,2) NULL,
  interests_score DECIMAL(5,2) NULL,
  subjects_goals_score DECIMAL(5,2) NULL,
  evidence_coverage DECIMAL(5,4) NOT NULL,
  reviewed_label TINYINT NULL,
  reviewer_source VARCHAR(100) NOT NULL,
  review_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_pair_date (anonymous_student_id, career_slug, feature_snapshot_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS feedback_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  career_slug VARCHAR(100) NOT NULL,
  event_type ENUM('bookmark', 'click', 'helpful', 'not_helpful') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fe_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_checklist_progress (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  project_slug VARCHAR(100) NOT NULL,
  checked_items_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_project (user_id, project_slug),
  CONSTRAINT fk_pcp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sample_practice_completions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  practice_slug VARCHAR(100) NOT NULL,
  completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_sample_practice (user_id, practice_slug),
  CONSTRAINT fk_spc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS module_completions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  module_key VARCHAR(120) NOT NULL,
  metadata_json LONGTEXT NULL,
  completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_module_user (user_id, module_key),
  CONSTRAINT fk_mod_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
