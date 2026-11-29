-- Rekapin! TiDB Cloud (MySQL-compatible) Database Schema

CREATE DATABASE IF NOT EXISTS `rekapin`;
USE `rekapin`;

CREATE TABLE IF NOT EXISTS `intern_profiles` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `nama_lengkap` VARCHAR(255) NOT NULL,
  `nim_instansi` VARCHAR(255) NOT NULL,
  `divisi_posisi` VARCHAR(255) NOT NULL,
  `nama_pembimbing` VARCHAR(255) NOT NULL,
  `whatsapp` VARCHAR(64) NOT NULL,
  `start_date` VARCHAR(16) NOT NULL,
  `end_date` VARCHAR(16) NOT NULL,
  `final_report_deadline` VARCHAR(16) NOT NULL DEFAULT '',
  `evaluation_deadline` VARCHAR(16) NOT NULL DEFAULT '',
  `schedule_notes` TEXT NULL,
  `updated_at` VARCHAR(40) NOT NULL
);

CREATE TABLE IF NOT EXISTS `daily_logs` (
  `id` VARCHAR(64) NOT NULL PRIMARY KEY,
  `log_date` VARCHAR(16) NOT NULL UNIQUE,
  `month` TINYINT NOT NULL,
  `week` TINYINT NOT NULL,
  `aktivitas` TEXT NOT NULL,
  `hasil` TEXT NOT NULL,
  `kendala_solusi` TEXT NOT NULL,
  `jam_kerja` VARCHAR(64) NOT NULL,
  `status` VARCHAR(32) NOT NULL,
  `checklist_json` LONGTEXT NOT NULL,
  `feedback` TEXT NOT NULL,
  `signed_confirmed` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_daily_logs_date` (`log_date`),
  INDEX `idx_daily_logs_month_status` (`month`, `status`)
);

CREATE TABLE IF NOT EXISTS `log_attachments` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `log_id` VARCHAR(64) NOT NULL,
  `log_date` VARCHAR(16) NOT NULL,
  `kind` VARCHAR(24) NOT NULL,
  `source` VARCHAR(24) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `mime` VARCHAR(128) NOT NULL,
  `data_url` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  INDEX `idx_attachments_log_id` (`log_id`),
  INDEX `idx_attachments_log_date` (`log_date`)
);

CREATE TABLE IF NOT EXISTS `daily_guides` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `month` TINYINT NOT NULL,
  `scope` VARCHAR(24) NOT NULL,
  `scope_value` VARCHAR(255) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `instructions` TEXT NOT NULL,
  `checklist_json` LONGTEXT NOT NULL,
  `attachment_name` VARCHAR(255) NOT NULL,
  `guide_file_json` LONGTEXT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_guides_month` (`month`)
);

CREATE TABLE IF NOT EXISTS `reference_documents` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `category` VARCHAR(32) NOT NULL,
  `month_scope` VARCHAR(16) NOT NULL,
  `description` TEXT NOT NULL,
  `content` MEDIUMTEXT NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_json` LONGTEXT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_docs_category` (`category`)
);

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `type` VARCHAR(24) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `body` TEXT NOT NULL,
  `date` VARCHAR(40) NOT NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `read_by_json` TEXT NULL,
  `target_json` TEXT NOT NULL,
  INDEX `idx_notifications_date` (`date`)
);

CREATE TABLE IF NOT EXISTS `log_comments` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `log_id` VARCHAR(64) NOT NULL,
  `role` VARCHAR(24) NOT NULL,
  `author` VARCHAR(255) NOT NULL,
  `body` TEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  INDEX `idx_log_comments_log_id` (`log_id`),
  INDEX `idx_log_comments_created` (`created_at`)
);

CREATE TABLE IF NOT EXISTS `log_revisions` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `log_id` VARCHAR(64) NOT NULL,
  `log_date` VARCHAR(16) NOT NULL,
  `from_status` VARCHAR(32) NOT NULL,
  `to_status` VARCHAR(32) NOT NULL,
  `before_json` LONGTEXT NOT NULL,
  `note` TEXT NOT NULL,
  `actor_role` VARCHAR(24) NOT NULL,
  `actor_name` VARCHAR(255) NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  INDEX `idx_log_revisions_log_id` (`log_id`),
  INDEX `idx_log_revisions_created` (`created_at`)
);

CREATE TABLE IF NOT EXISTS `attendance` (
  `attendance_date` VARCHAR(16) NOT NULL PRIMARY KEY,
  `check_in` VARCHAR(24) NOT NULL DEFAULT '',
  `check_out` VARCHAR(24) NOT NULL DEFAULT '',
  `note` TEXT NOT NULL,
  `lat` DECIMAL(10,7) NULL,
  `lng` DECIMAL(10,7) NULL,
  `updated_at` VARCHAR(40) NOT NULL
);

CREATE TABLE IF NOT EXISTS `leave_requests` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `start_date` VARCHAR(16) NOT NULL,
  `end_date` VARCHAR(16) NOT NULL,
  `type` VARCHAR(24) NOT NULL,
  `reason` TEXT NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'Diajukan',
  `attachment_json` LONGTEXT NULL,
  `review_note` TEXT NOT NULL,
  `reviewed_at` VARCHAR(40) NOT NULL DEFAULT '',
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_leave_status` (`status`),
  INDEX `idx_leave_dates` (`start_date`, `end_date`)
);

CREATE TABLE IF NOT EXISTS `announcements` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `body` TEXT NOT NULL,
  `date` VARCHAR(40) NOT NULL,
  INDEX `idx_announcements_date` (`date`)
);

CREATE TABLE IF NOT EXISTS `evaluation_templates` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `title` VARCHAR(255) NOT NULL,
  `notes` TEXT NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(128) NOT NULL,
  `file_data` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_eval_tpl_updated` (`updated_at`)
);

CREATE TABLE IF NOT EXISTS `performance_evaluations` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `intern_name` VARCHAR(255) NOT NULL,
  `intern_nim` VARCHAR(128) NOT NULL,
  `company_name` VARCHAR(255) NOT NULL,
  `period_label` VARCHAR(128) NOT NULL,
  `scores_json` TEXT NOT NULL,
  `final_score` DECIMAL(5,2) NOT NULL,
  `predicate` VARCHAR(64) NOT NULL,
  `notes` TEXT NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'Draft',
  `document_name` VARCHAR(255) NOT NULL DEFAULT '',
  `document_mime` VARCHAR(128) NOT NULL DEFAULT '',
  `document_data_url` LONGTEXT NOT NULL,
  `submitted_file_name` VARCHAR(255) NOT NULL DEFAULT '',
  `submitted_mime_type` VARCHAR(128) NOT NULL DEFAULT '',
  `submitted_file_data` LONGTEXT NULL,
  `submitted_confirmed` TINYINT(1) NOT NULL DEFAULT 0,
  `submitted_at` VARCHAR(40) NOT NULL DEFAULT '',
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_eval_status` (`status`),
  INDEX `idx_eval_updated` (`updated_at`)
);

CREATE TABLE IF NOT EXISTS `final_reports` (
  `id` VARCHAR(96) NOT NULL PRIMARY KEY,
  `intern_name` VARCHAR(255) NOT NULL,
  `intern_nim` VARCHAR(128) NOT NULL DEFAULT '',
  `title` VARCHAR(255) NOT NULL,
  `summary` TEXT NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `mime_type` VARCHAR(128) NOT NULL,
  `file_data` LONGTEXT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'Menunggu Review',
  `supervisor_feedback` TEXT NOT NULL,
  `submitted_at` VARCHAR(40) NOT NULL,
  `reviewed_at` VARCHAR(40) NOT NULL DEFAULT '',
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_final_reports_status` (`status`),
  INDEX `idx_final_reports_updated` (`updated_at`)
);
