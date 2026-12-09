-- Admin notification log (admin_notifications, admin_notification_recipients in
-- src/infrastructure/db/schema.ts). `npm run db:push` only reaches the dev branch:
-- run this once against production BEFORE deploying the code that reads it. Safe to re-run.

CREATE TABLE IF NOT EXISTS "admin_notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"segment" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"sent_by_admin_user_id" text,
	"sent_by_name" text NOT NULL,
	"device_count" integer NOT NULL,
	"accepted_count" integer NOT NULL,
	"skipped_recent_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "admin_notifications_created_at_idx" ON "admin_notifications" USING btree ("created_at");

CREATE TABLE IF NOT EXISTS "admin_notification_recipients" (
	"notification_id" text NOT NULL,
	"user_id" text NOT NULL,
	"opened_at" timestamp,
	CONSTRAINT "admin_notification_recipients_notification_id_user_id_pk" PRIMARY KEY("notification_id","user_id")
);

CREATE INDEX IF NOT EXISTS "admin_notification_recipients_user_id_idx" ON "admin_notification_recipients" USING btree ("user_id");

SELECT table_name, column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name IN ('admin_notifications', 'admin_notification_recipients')
ORDER BY table_name, ordinal_position;
