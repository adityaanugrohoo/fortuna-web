CREATE TABLE `articles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`excerpt` text NOT NULL,
	`body_md` text NOT NULL,
	`body_html` text NOT NULL,
	`cover_key` text,
	`cover_alt` text,
	`cover_width` integer,
	`cover_height` integer,
	`status` text DEFAULT 'draf' NOT NULL,
	`published_at` integer,
	`mentions_law` integer DEFAULT false NOT NULL,
	`legal_reviewed_by` text,
	`legal_reviewed_at` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	`archived_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `articles_slug_unique` ON `articles` (`slug`);--> statement-breakpoint
CREATE INDEX `articles_terbit` ON `articles` (`status`,`published_at`);--> statement-breakpoint
CREATE TABLE `clients` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`logo_key` text,
	`logo_width` integer,
	`logo_height` integer,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	`archived_at` integer
);
--> statement-breakpoint
CREATE TABLE `equipment` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`service_id` integer NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	`checklist` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	`archived_at` integer,
	FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `equipment_key_unique` ON `equipment` (`key`);--> statement-breakpoint
CREATE TABLE `faqs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`question` text NOT NULL,
	`answer` text NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	`archived_at` integer
);
--> statement-breakpoint
CREATE TABLE `gallery` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`alt` text NOT NULL,
	`image_key` text NOT NULL,
	`image_width` integer NOT NULL,
	`image_height` integer NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	`archived_at` integer
);
--> statement-breakpoint
CREATE TABLE `quote_requests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`company` text,
	`whatsapp` text NOT NULL,
	`equipment` text NOT NULL,
	`units` integer NOT NULL,
	`city` text NOT NULL,
	`notes` text,
	`consent_at` integer NOT NULL,
	`status` text DEFAULT 'baru' NOT NULL,
	`admin_notes` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	`archived_at` integer
);
--> statement-breakpoint
CREATE INDEX `quote_requests_daftar` ON `quote_requests` (`archived_at`,`created_at`);--> statement-breakpoint
CREATE INDEX `quote_requests_status` ON `quote_requests` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `services` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`summary` text NOT NULL,
	`items` text NOT NULL,
	`seo_title` text,
	`seo_description` text,
	`body_md` text,
	`body_html` text,
	`legal_basis` text,
	`legal_reviewed_by` text,
	`legal_reviewed_at` integer,
	`published` integer DEFAULT true NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	`archived_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `services_slug_unique` ON `services` (`slug`);--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY DEFAULT 1 NOT NULL,
	`company_name` text NOT NULL,
	`whatsapp` text NOT NULL,
	`phone` text,
	`email` text,
	`street` text,
	`city` text,
	`region` text,
	`postal_code` text,
	`sk_number` text,
	`sk_valid_until` text,
	`nib` text,
	`founded_year` integer,
	`client_count` integer,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_by` text,
	CONSTRAINT "settings_satu_baris" CHECK("settings"."id" = 1)
);
