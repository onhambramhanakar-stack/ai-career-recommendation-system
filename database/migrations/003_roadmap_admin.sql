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
