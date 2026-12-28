-- MCP OAuth (src/lib/server/mcp-oauth.ts). Additive only: one nullable column on agent_token
-- and four new tables. Safe to run more than once. Roll back by dropping the four tables and
-- agent_token.client_id.
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "client_id" text;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "oauth_client" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"redirect_uris" jsonb NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "oauth_code" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"user_id" text NOT NULL,
	"redirect_uri" text NOT NULL,
	"code_challenge" text NOT NULL,
	"scope" text NOT NULL,
	"auto_publish" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'oauth_code_user_id_user_id_fk') THEN
		ALTER TABLE "oauth_code" ADD CONSTRAINT "oauth_code_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id");
	END IF;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "oauth_token" (
	"id" text PRIMARY KEY NOT NULL,
	"agent_session_id" text NOT NULL,
	"kind" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mcp_call" (
	"day" date NOT NULL,
	"agent_session_id" text NOT NULL,
	"tool" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "mcp_call_day_agent_session_id_tool_pk" PRIMARY KEY ("day", "agent_session_id", "tool")
);
