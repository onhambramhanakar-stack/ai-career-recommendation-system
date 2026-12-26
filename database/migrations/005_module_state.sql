-- 005: Persistent state for 3D interactive modules (Skill Lab idempotent sample
-- completion, Project Studio checklists, and Student Guide visibility preference).

ALTER TABLE student_profiles
  ADD COLUMN guide_hidden TINYINT(1) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS module_completions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  module_key VARCHAR(120) NOT NULL,
  metadata_json LONGTEXT NULL,
  completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_module_user (user_id, module_key),
  CONSTRAINT fk_mod_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
