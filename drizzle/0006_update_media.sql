-- Tweet-style updates (src/lib/server/media.ts, docs/update-media.md) and update drafts that
-- belong to a project draft (src/lib/server/drafts.ts). Additive only: two nullable columns on
-- project_status, one nullable column on project_change, one new table. Safe to run more than once.
-- Roll back by dropping media_upload, project_status.media, project_status.article and
-- project_change.project_draft_id.
ALTER TABLE "project_status" ADD COLUMN IF NOT EXISTS "media" jsonb;
--> statement-breakpoint
ALTER TABLE "project_status" ADD COLUMN IF NOT EXISTS "article" text;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "media_upload" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"key" text NOT NULL,
	"kind" text NOT NULL,
	"content_type" text NOT NULL,
	"size" integer NOT NULL,
	"ticket_hash" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"width" integer,
	"height" integer,
	"error" text,
	"created_at" timestamp with time zone NOT NULL,
	"ready_at" timestamp with time zone,
	CONSTRAINT "media_upload_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "media_upload_user_idx" ON "media_upload" USING btree ("user_id","created_at");
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "project_draft_id" integer;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_change_project_draft_idx" ON "project_change" USING btree ("project_draft_id");
