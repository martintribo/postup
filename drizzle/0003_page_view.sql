-- Page view counts (src/lib/server/views.ts). Additive only: two new tables, nothing else is
-- touched. Safe to run more than once. Roll back with DROP TABLE page_view, page_view_recent.
CREATE TABLE IF NOT EXISTS "page_view" (
	"day" date NOT NULL,
	"path" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "page_view_day_path_pk" PRIMARY KEY ("day", "path")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "page_view_recent" (
	"bucket" timestamp with time zone PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL
);
