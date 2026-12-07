-- Upgrade a main-shaped database to the foundation schema.
-- Also tolerates the staging drift: post.place_id, post.goals, project.user_id,
-- place (plus photo_ref), place_review, place_tag, and the projects-agent tables
-- agent_token, project_change, and project_status (20292fd, which has no pitch).
-- Existing rows stay. Missing columns and tables are added. No row or column is dropped here.
-- google_place_id is cleared on unused places that share one id, so it can be unique.
-- The first statement raises, and the transaction rolls back, when an existing
-- column type disagrees, a parent key is missing, a duplicated google_place_id is on a
-- place that a post, review or tag uses,
-- a populated agent table is missing a required column, or rate_bucket,
-- paid_cache, or paid_spend exists with a missing column.
-- Extra tables that are not listed here are left as they are.
-- password_hash remains; only NOT NULL is dropped so an SSO account can have no password.
-- ends_at is filled from start_time + hours when it is still null.
DO $$
DECLARE
	bad text;
	cnt bigint;
	refs text;
	r record;
	labels text[];
BEGIN
	SELECT string_agg(format('%I.%I is %s, expected %s', c.table_name, c.column_name, c.udt_name, e.expected), '; ')
	INTO bad
	FROM (VALUES
		('user','id','text'),
		('user','age','int4'),
		('user','username','text'),
		('user','password_hash','text'),
		('user','display_name','text'),
		('user','avatar_url','text'),
		('user','email','text'),
		('user','bio','text'),
		('user','notify_prefs','jsonb'),
		('user','deleted_at','timestamptz'),
		('user','created_at','timestamptz'),
		('session','id','text'),
		('session','user_id','text'),
		('session','expires_at','timestamptz'),
		('post','id','int4'),
		('post','name','text'),
		('post','activity','text'),
		('post','location','text'),
		('post','latitude','float4'),
		('post','longitude','float4'),
		('post','hours','int4'),
		('post','goals','text'),
		('post','neighborhood','text'),
		('post','locality','text'),
		('post','district','text'),
		('post','place_id','int4'),
		('post','session_id','text'),
		('post','user_id','text'),
		('post','project_id','int4'),
		('post','created_at','timestamptz'),
		('post','start_time','timestamptz'),
		('post','ends_at','timestamptz'),
		('post','join_mode','join_mode'),
		('post','capacity','int4'),
		('post','status','post_status'),
		('post','photo_url','text'),
		('post','note','text'),
		('project','id','int4'),
		('project','name','text'),
		('project','type','text'),
		('project','short_description','text'),
		('project','description','text'),
		('project','active','bool'),
		('project','hidden','bool'),
		('project','session_id','text'),
		('project','user_id','text'),
		('project','created_at','timestamptz'),
		('project','updated_at','timestamptz'),
		('project','last_post_up_at','timestamptz'),
		('place','id','int4'),
		('place','name','text'),
		('place','address','text'),
		('place','latitude','float4'),
		('place','longitude','float4'),
		('place','mapbox_id','text'),
		('place','category','text'),
		('place','open_hours','jsonb'),
		('place','website','text'),
		('place','phone','text'),
		('place','google_place_id','text'),
		('place','parking','text'),
		('place','session_id','text'),
		('place','created_by','text'),
		('place','created_at','timestamptz'),
		('place','updated_at','timestamptz'),
		('place_review','id','int4'),
		('place_review','place_id','int4'),
		('place_review','user_id','text'),
		('place_review','session_id','text'),
		('place_review','rating','int4'),
		('place_review','text','text'),
		('place_review','wifi_rating','int4'),
		('place_review','noise_level','text'),
		('place_review','has_outlets','bool'),
		('place_review','created_at','timestamptz'),
		('place_tag','id','int4'),
		('place_tag','place_id','int4'),
		('place_tag','tag','text'),
		('place_tag','votes','int4'),
		('agent_token','id','text'),
		('agent_token','user_id','text'),
		('agent_token','agent_session_id','text'),
		('agent_token','scope','text'),
		('agent_token','expires_at','timestamptz'),
		('agent_token','revoked_at','timestamptz'),
		('agent_token','created_at','timestamptz'),
		('project_status','id','int4'),
		('project_status','project_id','int4'),
		('project_status','pitch','varchar'),
		('project_status','title','text'),
		('project_status','body','text'),
		('project_status','occurred_at','timestamptz'),
		('project_status','created_at','timestamptz'),
		('project_change','id','int4'),
		('project_change','user_id','text'),
		('project_change','agent_session_id','text'),
		('project_change','action','text'),
		('project_change','target_project_id','int4'),
		('project_change','payload','jsonb'),
		('project_change','status','text'),
		('project_change','created_at','timestamptz'),
		('project_change','reviewed_at','timestamptz'),
		('rate_bucket','key','text'),
		('rate_bucket','count','int4'),
		('rate_bucket','window_start','timestamptz'),
		('paid_cache','key','text'),
		('paid_cache','payload','jsonb'),
		('paid_cache','fetched_at','timestamptz'),
		('paid_spend','provider','text'),
		('paid_spend','day','text'),
		('paid_spend','n','int4')
	) AS e(table_name, column_name, expected)
	JOIN information_schema.columns c
		ON c.table_schema = 'public' AND c.table_name = e.table_name AND c.column_name = e.column_name
	WHERE c.udt_name IS DISTINCT FROM e.expected;
	IF bad IS NOT NULL THEN
		RAISE EXCEPTION 'migration preflight: %', bad;
	END IF;

	-- Each data check runs through EXECUTE behind its own IF, so a table or column
	-- that does not exist is never planned. A clean main database has no place.
	-- Duplicate google_place_id values are cleared later in this file (every row of each group),
	-- because there is no telling which row's id is right. That is only safe while no post,
	-- review or tag uses a row in such a group. If one does, a person has to decide.
	IF to_regclass('public.place') IS NOT NULL AND EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'place' AND column_name = 'google_place_id'
	) THEN
		refs := '';
		IF EXISTS (
			SELECT 1 FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = 'post' AND column_name = 'place_id'
		) THEN
			refs := refs || ' OR EXISTS (SELECT 1 FROM public.post r WHERE r.place_id = p.id)';
		END IF;
		IF EXISTS (
			SELECT 1 FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = 'place_review' AND column_name = 'place_id'
		) THEN
			refs := refs || ' OR EXISTS (SELECT 1 FROM public.place_review r WHERE r.place_id = p.id)';
		END IF;
		IF EXISTS (
			SELECT 1 FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = 'place_tag' AND column_name = 'place_id'
		) THEN
			refs := refs || ' OR EXISTS (SELECT 1 FROM public.place_tag r WHERE r.place_id = p.id)';
		END IF;
		EXECUTE 'SELECT count(*) FROM public.place p WHERE p.google_place_id IN ('
			|| 'SELECT google_place_id FROM public.place WHERE google_place_id IS NOT NULL '
			|| 'GROUP BY google_place_id HAVING count(*) > 1) AND (false' || refs || ')' INTO cnt;
		IF cnt > 0 THEN
			RAISE EXCEPTION 'migration preflight: place.google_place_id has duplicate values on % place rows that a post, review or tag uses', cnt;
		END IF;
	END IF;

	IF EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'post' AND column_name = 'place_id'
	) THEN
		IF to_regclass('public.place') IS NULL THEN
			EXECUTE 'SELECT count(*) FROM public.post WHERE place_id IS NOT NULL' INTO cnt;
		ELSE
			EXECUTE 'SELECT count(*) FROM public.post p WHERE p.place_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.place x WHERE x.id = p.place_id)' INTO cnt;
		END IF;
		IF cnt > 0 THEN
			RAISE EXCEPTION 'migration preflight: post.place_id has values missing from place';
		END IF;
	END IF;

	IF EXISTS (
		SELECT 1 FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'project' AND column_name = 'user_id'
	) THEN
		EXECUTE 'SELECT count(*) FROM public.project j WHERE j.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public."user" u WHERE u.id = j.user_id)' INTO cnt;
		IF cnt > 0 THEN
			RAISE EXCEPTION 'migration preflight: project.user_id has values missing from user';
		END IF;
	END IF;

	IF EXISTS (
		SELECT 1 FROM pg_type t
		JOIN pg_namespace n ON n.oid = t.typnamespace
		WHERE n.nspname = 'public' AND t.typname = 'join_mode'
	) THEN
		SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder) INTO labels
		FROM pg_enum e
		JOIN pg_type t ON t.oid = e.enumtypid
		JOIN pg_namespace n ON n.oid = t.typnamespace
		WHERE n.nspname = 'public' AND t.typname = 'join_mode';
		IF labels IS DISTINCT FROM ARRAY['open','ask'] THEN
			RAISE EXCEPTION 'migration preflight: join_mode labels differ';
		END IF;
	END IF;
	IF EXISTS (
		SELECT 1 FROM pg_type t
		JOIN pg_namespace n ON n.oid = t.typnamespace
		WHERE n.nspname = 'public' AND t.typname = 'join_status'
	) THEN
		SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder) INTO labels
		FROM pg_enum e
		JOIN pg_type t ON t.oid = e.enumtypid
		JOIN pg_namespace n ON n.oid = t.typnamespace
		WHERE n.nspname = 'public' AND t.typname = 'join_status';
		IF labels IS DISTINCT FROM ARRAY['pending','approved','declined','left','removed'] THEN
			RAISE EXCEPTION 'migration preflight: join_status labels differ';
		END IF;
	END IF;
	IF EXISTS (
		SELECT 1 FROM pg_type t
		JOIN pg_namespace n ON n.oid = t.typnamespace
		WHERE n.nspname = 'public' AND t.typname = 'post_status'
	) THEN
		SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder) INTO labels
		FROM pg_enum e
		JOIN pg_type t ON t.oid = e.enumtypid
		JOIN pg_namespace n ON n.oid = t.typnamespace
		WHERE n.nspname = 'public' AND t.typname = 'post_status';
		IF labels IS DISTINCT FROM ARRAY['live','ended','cancelled'] THEN
			RAISE EXCEPTION 'migration preflight: post_status labels differ';
		END IF;
	END IF;

	FOR r IN
		SELECT * FROM (VALUES
			('agent_token','user_id'),
			('agent_token','agent_session_id'),
			('agent_token','expires_at'),
			('agent_token','created_at'),
			('project_status','project_id'),
			('project_status','body'),
			('project_status','occurred_at'),
			('project_status','created_at'),
			('project_change','user_id'),
			('project_change','agent_session_id'),
			('project_change','action'),
			('project_change','payload'),
			('project_change','created_at')
		) AS v(tbl, col)
	LOOP
		IF to_regclass('public.' || r.tbl) IS NULL THEN
			CONTINUE;
		END IF;
		IF EXISTS (
			SELECT 1 FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = r.tbl AND column_name = r.col
		) THEN
			CONTINUE;
		END IF;
		EXECUTE format('SELECT count(*) FROM %I', r.tbl) INTO cnt;
		IF cnt > 0 THEN
			RAISE EXCEPTION 'migration preflight: %.% is missing and the table has rows', r.tbl, r.col;
		END IF;
	END LOOP;

	-- These three are created whole. A present table with a missing column is not repaired.
	FOR r IN
		SELECT * FROM (VALUES
			('rate_bucket','key'),
			('rate_bucket','count'),
			('rate_bucket','window_start'),
			('paid_cache','key'),
			('paid_cache','payload'),
			('paid_cache','fetched_at'),
			('paid_spend','provider'),
			('paid_spend','day'),
			('paid_spend','n')
		) AS v(tbl, col)
	LOOP
		IF to_regclass('public.' || r.tbl) IS NULL THEN
			CONTINUE;
		END IF;
		IF NOT EXISTS (
			SELECT 1 FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = r.tbl AND column_name = r.col
		) THEN
			RAISE EXCEPTION 'migration preflight: %.% is missing', r.tbl, r.col;
		END IF;
	END LOOP;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	CREATE TYPE "public"."join_mode" AS ENUM('open', 'ask');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	CREATE TYPE "public"."join_status" AS ENUM('pending', 'approved', 'declined', 'left', 'removed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	CREATE TYPE "public"."post_status" AS ENUM('live', 'ended', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "agent_token" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"agent_session_id" text NOT NULL,
	"scope" text DEFAULT 'projects' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "block" (
	"blocker_id" text NOT NULL,
	"blocked_id" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "block_blocker_id_blocked_id_pk" PRIMARY KEY("blocker_id","blocked_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "chat_read" (
	"post_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"last_read_id" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "chat_read_post_id_user_id_pk" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "device_token" (
	"token" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"platform" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "follow" (
	"follower_id" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "follow_follower_id_target_type_target_id_pk" PRIMARY KEY("follower_id","target_type","target_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "join_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"reason" text,
	"status" "join_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "message" (
	"id" serial PRIMARY KEY NOT NULL,
	"post_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notification" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"post_id" integer,
	"actor_id" text,
	"body" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "oauth_account" (
	"provider" text NOT NULL,
	"provider_user_id" text NOT NULL,
	"user_id" text NOT NULL,
	"email" text,
	"created_at" timestamp with time zone,
	CONSTRAINT "oauth_account_provider_provider_user_id_pk" PRIMARY KEY("provider","provider_user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "paid_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"payload" jsonb NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "paid_spend" (
	"provider" text NOT NULL,
	"day" text NOT NULL,
	"n" integer NOT NULL,
	CONSTRAINT "paid_spend_provider_day_pk" PRIMARY KEY("provider","day")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "place" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text NOT NULL,
	"latitude" real NOT NULL,
	"longitude" real NOT NULL,
	"mapbox_id" text,
	"category" text,
	"open_hours" jsonb,
	"website" text,
	"phone" text,
	"google_place_id" text,
	"parking" text,
	"session_id" text,
	"created_by" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "place_review" (
	"id" serial PRIMARY KEY NOT NULL,
	"place_id" integer NOT NULL,
	"user_id" text,
	"session_id" text,
	"rating" integer NOT NULL,
	"text" text,
	"wifi_rating" integer,
	"noise_level" text,
	"has_outlets" boolean,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "place_tag" (
	"id" serial PRIMARY KEY NOT NULL,
	"place_id" integer NOT NULL,
	"tag" text NOT NULL,
	"votes" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "project_change" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"agent_session_id" text NOT NULL,
	"action" text NOT NULL,
	"target_project_id" integer,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"reviewed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "project_status" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"pitch" varchar(60),
	"title" text,
	"body" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rate_bucket" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"window_start" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "report" (
	"id" serial PRIMARY KEY NOT NULL,
	"reporter_id" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"reason" text NOT NULL,
	"details" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "user" ALTER COLUMN "password_hash" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "goals" text;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "place_id" integer;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "user_id" text;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "project_id" integer;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "ends_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "join_mode" "join_mode" DEFAULT 'open' NOT NULL;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "capacity" integer;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "status" "post_status" DEFAULT 'live' NOT NULL;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "photo_url" text;
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN IF NOT EXISTS "note" text;
--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN IF NOT EXISTS "hidden" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN IF NOT EXISTS "user_id" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "display_name" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "avatar_url" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "email" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "bio" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "notify_prefs" jsonb;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "name" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "address" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "latitude" real;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "longitude" real;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "mapbox_id" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "category" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "open_hours" jsonb;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "website" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "phone" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "google_place_id" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "parking" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "session_id" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "created_by" text;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "place" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "place_id" integer;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "user_id" text;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "session_id" text;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "rating" integer;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "text" text;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "wifi_rating" integer;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "noise_level" text;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "has_outlets" boolean;
--> statement-breakpoint
ALTER TABLE "place_review" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "place_tag" ADD COLUMN IF NOT EXISTS "place_id" integer;
--> statement-breakpoint
ALTER TABLE "place_tag" ADD COLUMN IF NOT EXISTS "tag" text;
--> statement-breakpoint
ALTER TABLE "place_tag" ADD COLUMN IF NOT EXISTS "votes" integer DEFAULT 1;
--> statement-breakpoint
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "user_id" text;
--> statement-breakpoint
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "agent_session_id" text;
--> statement-breakpoint
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "scope" text DEFAULT 'projects';
--> statement-breakpoint
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "revoked_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "agent_token" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "user_id" text;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "agent_session_id" text;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "action" text;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "target_project_id" integer;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "payload" jsonb;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'pending';
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "project_change" ADD COLUMN IF NOT EXISTS "reviewed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "project_status" ADD COLUMN IF NOT EXISTS "project_id" integer;
--> statement-breakpoint
ALTER TABLE "project_status" ADD COLUMN IF NOT EXISTS "pitch" varchar(60);
--> statement-breakpoint
ALTER TABLE "project_status" ADD COLUMN IF NOT EXISTS "title" text;
--> statement-breakpoint
ALTER TABLE "project_status" ADD COLUMN IF NOT EXISTS "body" text;
--> statement-breakpoint
ALTER TABLE "project_status" ADD COLUMN IF NOT EXISTS "occurred_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "project_status" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.agent_token'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "agent_token" ADD CONSTRAINT "agent_token_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.block'::regclass AND c.contype = 'f' AND a.attname = 'blocker_id'
	) THEN
		ALTER TABLE "block" ADD CONSTRAINT "block_blocker_id_user_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.block'::regclass AND c.contype = 'f' AND a.attname = 'blocked_id'
	) THEN
		ALTER TABLE "block" ADD CONSTRAINT "block_blocked_id_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.chat_read'::regclass AND c.contype = 'f' AND a.attname = 'post_id'
	) THEN
		ALTER TABLE "chat_read" ADD CONSTRAINT "chat_read_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.chat_read'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "chat_read" ADD CONSTRAINT "chat_read_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.device_token'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "device_token" ADD CONSTRAINT "device_token_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.follow'::regclass AND c.contype = 'f' AND a.attname = 'follower_id'
	) THEN
		ALTER TABLE "follow" ADD CONSTRAINT "follow_follower_id_user_id_fk" FOREIGN KEY ("follower_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.join_request'::regclass AND c.contype = 'f' AND a.attname = 'post_id'
	) THEN
		ALTER TABLE "join_request" ADD CONSTRAINT "join_request_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.join_request'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "join_request" ADD CONSTRAINT "join_request_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.message'::regclass AND c.contype = 'f' AND a.attname = 'post_id'
	) THEN
		ALTER TABLE "message" ADD CONSTRAINT "message_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.message'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "message" ADD CONSTRAINT "message_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.notification'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.notification'::regclass AND c.contype = 'f' AND a.attname = 'post_id'
	) THEN
		ALTER TABLE "notification" ADD CONSTRAINT "notification_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.notification'::regclass AND c.contype = 'f' AND a.attname = 'actor_id'
	) THEN
		ALTER TABLE "notification" ADD CONSTRAINT "notification_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.oauth_account'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "oauth_account" ADD CONSTRAINT "oauth_account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.place'::regclass AND c.contype = 'f' AND a.attname = 'created_by'
	) THEN
		ALTER TABLE "place" ADD CONSTRAINT "place_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
-- Clear google_place_id on every row of a duplicate group so the unique constraint below can be
-- added. Rows stay. The preflight already refused groups that a post, review or tag uses.
-- Cafe refresh looks the id up again later and tolerates a unique violation.
DO $$
DECLARE
	cleared bigint;
BEGIN
	UPDATE "place" SET "google_place_id" = NULL
	WHERE "google_place_id" IN (
		SELECT "google_place_id" FROM "place"
		WHERE "google_place_id" IS NOT NULL
		GROUP BY "google_place_id" HAVING count(*) > 1
	);
	GET DIAGNOSTICS cleared = ROW_COUNT;
	IF cleared > 0 THEN
		RAISE NOTICE 'migration: cleared place.google_place_id on % rows that shared an id', cleared;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.place'::regclass AND c.contype = 'u' AND a.attname = 'google_place_id' AND cardinality(c.conkey) = 1
	) THEN
		ALTER TABLE "place" ADD CONSTRAINT "place_google_place_id_unique" UNIQUE ("google_place_id");
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conrelid = 'public.place'::regclass AND contype = 'p'
	) THEN
		ALTER TABLE "place" ADD CONSTRAINT "place_pkey" PRIMARY KEY ("id");
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.place_review'::regclass AND c.contype = 'f' AND a.attname = 'place_id'
	) THEN
		ALTER TABLE "place_review" ADD CONSTRAINT "place_review_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.place_review'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "place_review" ADD CONSTRAINT "place_review_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.place_tag'::regclass AND c.contype = 'f' AND a.attname = 'place_id'
	) THEN
		ALTER TABLE "place_tag" ADD CONSTRAINT "place_tag_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.project_change'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "project_change" ADD CONSTRAINT "project_change_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.project_change'::regclass AND c.contype = 'f' AND a.attname = 'target_project_id'
	) THEN
		ALTER TABLE "project_change" ADD CONSTRAINT "project_change_target_project_id_project_id_fk" FOREIGN KEY ("target_project_id") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.project_status'::regclass AND c.contype = 'f' AND a.attname = 'project_id'
	) THEN
		ALTER TABLE "project_status" ADD CONSTRAINT "project_status_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.report'::regclass AND c.contype = 'f' AND a.attname = 'reporter_id'
	) THEN
		ALTER TABLE "report" ADD CONSTRAINT "report_reporter_id_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "join_request_post_user_idx" ON "join_request" USING btree ("post_id","user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "message_post_idx" ON "message" USING btree ("post_id","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_user_idx" ON "notification" USING btree ("user_id","created_at");
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.post'::regclass AND c.contype = 'f' AND a.attname = 'place_id'
	) THEN
		ALTER TABLE "post" ADD CONSTRAINT "post_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.post'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "post" ADD CONSTRAINT "post_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.project'::regclass AND c.contype = 'f' AND a.attname = 'user_id'
	) THEN
		ALTER TABLE "project" ADD CONSTRAINT "project_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
UPDATE "post" SET "ends_at" = "start_time" + ("hours" * interval '1 hour') WHERE "ends_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "post_status_ends_at_idx" ON "post" USING btree ("status","ends_at");
