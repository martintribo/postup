-- Agent drafts (src/lib/server/drafts.ts). Additive only: new nullable or defaulted columns on
-- agent_token and project_change. Existing rows keep their values; old tokens get
-- auto_publish = false, which is the safe default. Safe to run more than once.
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "label" text;
--> statement-breakpoint
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "auto_publish" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "edits" jsonb;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "revisions" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
