-- Project cover pictures (src/lib/project-cover.ts, docs/agent-drafts.md). Additive only: one
-- nullable jsonb column, {url, alt, width, height}. Projects without one fall back to their newest
-- update's first image. Safe to run more than once. Roll back by dropping project.cover_media.
ALTER TABLE "project" ADD COLUMN IF NOT EXISTS "cover_media" jsonb;
