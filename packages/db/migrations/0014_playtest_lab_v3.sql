PRAGMA foreign_keys=OFF;
--> statement-breakpoint
DROP TABLE IF EXISTS `organization_invites`;
--> statement-breakpoint
DROP TABLE IF EXISTS `organization_memberships`;
--> statement-breakpoint
DROP TABLE IF EXISTS `project_quotas`;
--> statement-breakpoint
DROP TABLE IF EXISTS `payments`;
--> statement-breakpoint
DROP TABLE IF EXISTS `processed_webhooks`;
--> statement-breakpoint
DROP TABLE IF EXISTS `profile`;
--> statement-breakpoint
CREATE TABLE `__new_projects` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_projects`(`id`, `user_id`, `name`, `created_at`) SELECT `id`, `user_id`, `name`, `created_at` FROM `projects`;
--> statement-breakpoint
DROP TABLE `projects`;
--> statement-breakpoint
ALTER TABLE `__new_projects` RENAME TO `projects`;
--> statement-breakpoint
CREATE INDEX `projects_userId_idx` ON `projects` (`user_id`);
--> statement-breakpoint
DROP TABLE IF EXISTS `organizations`;
--> statement-breakpoint
CREATE TABLE `playtest_pins` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`session_id` text NOT NULL,
	`game_build_id` text,
	`category` text NOT NULL,
	`elapsed_sec` integer DEFAULT 0 NOT NULL,
	`fps` integer,
	`note` text,
	`recent_logs_json` text,
	`screenshot_r2_key` text,
	`browser_info` text,
	`gpu_renderer` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`game_build_id`) REFERENCES `game_builds`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `playtest_pins_projectId_idx` ON `playtest_pins` (`project_id`);
--> statement-breakpoint
CREATE INDEX `playtest_pins_buildId_idx` ON `playtest_pins` (`game_build_id`);
--> statement-breakpoint
CREATE INDEX `playtest_pins_projectId_createdAt_idx` ON `playtest_pins` (`project_id`,`created_at`);
--> statement-breakpoint
PRAGMA foreign_keys=ON;
