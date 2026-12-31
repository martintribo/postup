/**
 * Local proof for drizzle/0002 + 0001 + 0003 + 0004 + 0005 + 0006 + 0007 against scratch databases on the hub Postgres:
 * postup_mig_clean (main 684fb0d), postup_mig_drift (staging drift), and two shapes
 * the preflight must reject (postup_mig_dup, postup_mig_badtype).
 * Refuses a non-local host. Never prints a connection string. Never migrates `postup`.
 *
 *   node scripts/verify/prove-migrate.mjs
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { readHub } from './hub-env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const hub = readHub(root);
const parsed = new URL(hub.browserUrl);
if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
	throw new Error('refusing non-local database host');
}
if (/neon/i.test(hub.browserUrl)) throw new Error('refusing neon');
if (!parsed.pathname.endsWith('/postup'))
	throw new Error('admin url must be the browsing database postup');

function urlFor(name) {
	const u = new URL(hub.browserUrl);
	u.pathname = '/' + name;
	return u.toString();
}

const admin = postgres(hub.browserUrl, { max: 1, onnotice() {} });

async function recreate(name) {
	await admin.unsafe(
		`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${name}' AND pid <> pg_backend_pid()`
	);
	await admin.unsafe(`DROP DATABASE IF EXISTS ${name}`);
	await admin.unsafe(`CREATE DATABASE ${name}`);
	return postgres(urlFor(name), { max: 1, onnotice() {} });
}

async function execAll(db, statements) {
	for (const stmt of statements) await db.unsafe(stmt);
}

function migrate(name) {
	return new Promise((resolve) => {
		const child = spawn(root + '/node_modules/.bin/drizzle-kit', ['migrate'], {
			cwd: root,
			env: { ...process.env, DATABASE_URL: urlFor(name) }
		});
		let out = '';
		child.stdout.on('data', (d) => {
			out += d;
		});
		child.stderr.on('data', (d) => {
			out += d;
		});
		child.on('close', (code) => {
			resolve({
				code,
				out: out.replace(/postgres:\/\/\S+/gi, 'postgres://redacted')
			});
		});
	});
}

const past = `now() - interval '5 days'`;

const mainTables = [
	`CREATE TABLE "user" (
		id text PRIMARY KEY,
		age integer,
		username text NOT NULL CONSTRAINT user_username_unique UNIQUE,
		password_hash text NOT NULL
	)`,
	`CREATE TABLE session (
		id text PRIMARY KEY,
		user_id text NOT NULL CONSTRAINT session_user_id_user_id_fk REFERENCES "user"(id),
		expires_at timestamptz NOT NULL
	)`,
	`CREATE TABLE post (
		id serial PRIMARY KEY,
		name text NOT NULL,
		activity text NOT NULL,
		location text NOT NULL,
		latitude real NOT NULL,
		longitude real NOT NULL,
		hours integer NOT NULL,
		neighborhood text,
		locality text,
		district text,
		session_id text,
		created_at timestamptz NOT NULL,
		start_time timestamptz NOT NULL
	)`,
	`CREATE TABLE project (
		id serial PRIMARY KEY,
		name text NOT NULL,
		type text NOT NULL DEFAULT 'software',
		short_description text NOT NULL,
		description text NOT NULL,
		active boolean NOT NULL DEFAULT true,
		session_id text,
		created_at timestamptz NOT NULL,
		updated_at timestamptz NOT NULL,
		last_post_up_at timestamptz
	)`
];

function usersAndRows(withDriftColumns) {
	const postExtra = withDriftColumns ? ', goals, place_id' : '';
	const postVals = withDriftColumns ? ', null, null' : '';
	const projExtra = withDriftColumns ? ', user_id' : '';
	return [
		`INSERT INTO "user" (id, username, password_hash) VALUES
			('u1','maya','hash-maya'),
			('u2','sam','hash-sam'),
			('u3','a','hash-a'),
			('u4','b','hash-b')`,
		`INSERT INTO post (name, activity, location, latitude, longitude, hours, created_at, start_time${postExtra}) VALUES
			('Coffee','chat','Bean',34.0,-118.2,2, ${past}, ${past}${postVals}),
			('Walk','walk','Park',34.1,-118.3,1, ${past}, ${past}${postVals})`,
		`INSERT INTO project (name, type, short_description, description, created_at, updated_at${projExtra}) VALUES
			('P1','software','s','d', now(), now()${withDriftColumns ? ",'u1'" : ''}),
			('P2','software','s','d', now(), now()${withDriftColumns ? ",'u2'" : ''}),
			('P3','software','s','d', now(), now()${withDriftColumns ? ",'u3'" : ''}),
			('P4','software','s','d', now(), now()${withDriftColumns ? ",'u4'" : ''}),
			('P5','software','s','d', now(), now()${withDriftColumns ? ', null' : ''})`
	];
}

const driftExtras = [
	`ALTER TABLE post ADD COLUMN goals text`,
	`ALTER TABLE post ADD COLUMN place_id integer`,
	`ALTER TABLE project ADD COLUMN user_id text`,
	`CREATE TABLE place (
		id serial PRIMARY KEY,
		name text NOT NULL,
		address text NOT NULL,
		latitude real NOT NULL,
		longitude real NOT NULL,
		mapbox_id text,
		category text,
		open_hours jsonb,
		website text,
		phone text,
		google_place_id text,
		parking text,
		session_id text,
		created_by text,
		created_at timestamptz NOT NULL,
		updated_at timestamptz NOT NULL,
		photo_ref text
	)`,
	`ALTER TABLE place ADD CONSTRAINT place_created_by_user_id_fk FOREIGN KEY (created_by) REFERENCES "user"(id)`,
	`CREATE TABLE place_review (
		id serial PRIMARY KEY,
		place_id integer NOT NULL CONSTRAINT place_review_place_id_place_id_fk REFERENCES place(id),
		user_id text CONSTRAINT place_review_user_id_user_id_fk REFERENCES "user"(id),
		session_id text,
		rating integer NOT NULL,
		text text,
		wifi_rating integer,
		noise_level text,
		has_outlets boolean,
		created_at timestamptz NOT NULL
	)`,
	`CREATE TABLE place_tag (
		id serial PRIMARY KEY,
		place_id integer NOT NULL CONSTRAINT place_tag_place_id_place_id_fk REFERENCES place(id),
		tag text NOT NULL,
		votes integer NOT NULL DEFAULT 1
	)`,
	`CREATE TABLE agent_token (
		id text PRIMARY KEY,
		user_id text NOT NULL CONSTRAINT agent_token_user_id_user_id_fk REFERENCES "user"(id),
		agent_session_id text NOT NULL,
		scope text NOT NULL DEFAULT 'projects',
		expires_at timestamptz NOT NULL,
		revoked_at timestamptz,
		created_at timestamptz NOT NULL
	)`,
	`CREATE TABLE project_status (
		id serial PRIMARY KEY,
		project_id integer NOT NULL CONSTRAINT project_status_project_id_project_id_fk REFERENCES project(id),
		title text,
		body text NOT NULL,
		occurred_at timestamptz NOT NULL,
		created_at timestamptz NOT NULL
	)`,
	`CREATE TABLE project_change (
		id serial PRIMARY KEY,
		user_id text NOT NULL CONSTRAINT project_change_user_id_user_id_fk REFERENCES "user"(id),
		agent_session_id text NOT NULL,
		action text NOT NULL,
		target_project_id integer CONSTRAINT project_change_target_project_id_project_id_fk REFERENCES project(id),
		payload jsonb NOT NULL,
		status text NOT NULL DEFAULT 'pending',
		created_at timestamptz NOT NULL,
		reviewed_at timestamptz
	)`,
	`INSERT INTO place (name, address, latitude, longitude, google_place_id, photo_ref, created_by, created_at, updated_at)
		VALUES ('Drift Cafe','1 Main',34.2,-118.6,'g-drift','kept-photo','u1', now(), now())`,
	// Staging 005: 18 google ids shared by 2 rows each, none used by a post, review or tag.
	// Different cafes sharing one id, and true duplicates at one address. Kept, ids cleared.
	`INSERT INTO place (name, address, latitude, longitude, google_place_id, created_at, updated_at) VALUES
		('Starbucks','8400 Lincoln Blvd',33.96,-118.42,'g-dup-sbux', now(), now()),
		('Starbucks','8701 Lincoln Blvd',33.95,-118.42,'g-dup-sbux', now(), now()),
		('Peet''s Coffee','820 PCH',33.92,-118.39,'g-dup-peets', now(), now()),
		('Peet''s Coffee','328 Manhattan Beach Blvd',33.88,-118.40,'g-dup-peets', now(), now()),
		('ZuTaza','Av. Blancarte 190',31.86,-116.62,'g-dup-zutaza', now(), now()),
		('ZuTaza','Av. Blancarte 190',31.86,-116.62,'g-dup-zutaza', now(), now()),
		('Lone Cafe','9 Elm',34.0,-118.3,'g-unique', now(), now())`,
	`INSERT INTO place_review (place_id, user_id, rating, text, created_at) VALUES ((SELECT id FROM place WHERE name = 'Drift Cafe'), 'u1', 5, 'good wifi', now())`,
	`INSERT INTO place_tag (place_id, tag) VALUES ((SELECT id FROM place WHERE name = 'Drift Cafe'), 'quiet')`,
	`UPDATE post SET place_id = (SELECT id FROM place WHERE name = 'Drift Cafe'), goals = 'ship' WHERE name = 'Coffee'`,
	`ALTER TABLE post ADD CONSTRAINT post_place_id_place_id_fk FOREIGN KEY (place_id) REFERENCES place(id)`,
	`UPDATE project SET user_id = 'u1' WHERE name = 'P1'`,
	`UPDATE project SET user_id = 'u2' WHERE name = 'P2'`,
	`UPDATE project SET user_id = 'u3' WHERE name = 'P3'`,
	`UPDATE project SET user_id = 'u4' WHERE name = 'P4'`,
	`ALTER TABLE project ADD CONSTRAINT project_user_id_user_id_fk FOREIGN KEY (user_id) REFERENCES "user"(id)`,
	`INSERT INTO project_status (project_id, title, body, occurred_at, created_at)
		VALUES ((SELECT id FROM project WHERE name = 'P1'), 'Old', 'old status', now(), now())`,
	`INSERT INTO agent_token (id, user_id, agent_session_id, expires_at, created_at)
		VALUES ('tok1','u1','sess-1', now() + interval '1 day', now())`,
	`INSERT INTO project_change (user_id, agent_session_id, action, payload, created_at)
		VALUES ('u1','sess-1','edit','{}'::jsonb, now())`,
	// Staging after the 005 preflight stop: drizzle's journal table exists and is empty.
	`CREATE SCHEMA drizzle`,
	`CREATE TABLE drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)`
];

const dupExtras = [
	`ALTER TABLE post ADD COLUMN goals text`,
	`ALTER TABLE post ADD COLUMN place_id integer`,
	`ALTER TABLE project ADD COLUMN user_id text`,
	`CREATE TABLE place (
		id serial PRIMARY KEY,
		name text NOT NULL,
		address text NOT NULL,
		latitude real NOT NULL,
		longitude real NOT NULL,
		google_place_id text,
		photo_ref text,
		created_at timestamptz NOT NULL DEFAULT now(),
		updated_at timestamptz NOT NULL DEFAULT now()
	)`,
	`INSERT INTO place (name, address, latitude, longitude, google_place_id, photo_ref) VALUES
		('A','a',1,1,'dup-g','kept-photo'),
		('B','b',1,1,'dup-g','kept-photo')`,
	// A post uses one row of the duplicate group, so clearing the id needs a person.
	`UPDATE post SET place_id = (SELECT id FROM place WHERE name = 'A') WHERE name = 'Coffee'`,
	`CREATE TABLE project_status (
		id serial PRIMARY KEY,
		project_id integer NOT NULL REFERENCES project(id),
		body text NOT NULL,
		occurred_at timestamptz NOT NULL,
		created_at timestamptz NOT NULL DEFAULT now()
	)`,
	`INSERT INTO project_status (project_id, body, occurred_at)
		VALUES ((SELECT id FROM project LIMIT 1), 'keep me', now())`
];

function fail(label, detail) {
	console.log('FAIL', label);
	if (detail) console.log(String(detail).slice(-1500));
	process.exitCode = 1;
}

async function column(db, table, col) {
	const rows = await db`
		SELECT udt_name, is_nullable, character_maximum_length
		FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = ${table} AND column_name = ${col}`;
	return rows[0] || null;
}

/** 0003: page_view (day, path, count; pk day+path) and page_view_recent (bucket pk, count), both empty. */
async function pageViewTables(name) {
	const db = postgres(urlFor(name), { max: 1, onnotice() {} });
	try {
		const cols = await db`
			SELECT table_name, column_name, udt_name, is_nullable FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name IN ('page_view', 'page_view_recent')
			ORDER BY table_name, ordinal_position`;
		const pks = await db`
			SELECT c.conrelid::regclass::text AS t, array_to_string(array_agg(a.attname ORDER BY a.attnum), ',') AS cols
			FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
			WHERE c.contype = 'p' AND c.conrelid::regclass::text IN ('page_view', 'page_view_recent')
			GROUP BY 1 ORDER BY 1`;
		const shape = cols
			.map((c) => `${c.table_name}.${c.column_name}:${c.udt_name}:${c.is_nullable}`)
			.join(' ');
		return (
			shape ===
				'page_view.day:date:NO page_view.path:text:NO page_view.count:int4:NO page_view_recent.bucket:timestamptz:NO page_view_recent.count:int4:NO' &&
			pks.map((r) => `${r.t}(${r.cols})`).join(' ') ===
				'page_view(day,path) page_view_recent(bucket)'
		);
	} finally {
		await db.end();
	}
}

async function journalCount(db) {
	const reg = await db`SELECT to_regclass('drizzle.__drizzle_migrations') AS j`;
	if (!reg[0].j) return null;
	const rows = await db`SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations`;
	return rows[0].n;
}

// PROVE_SHAPE_ONLY=1 builds the unmigrated drift fixture as postup_mig_shape and stops, for a dump diff.
if (process.env.PROVE_SHAPE_ONLY === '1') {
	const db = await recreate('postup_mig_shape');
	await execAll(db, [...mainTables, ...usersAndRows(false), ...driftExtras]);
	await db.end();
	await admin.end();
	console.log('built postup_mig_shape');
	process.exit(0);
}

const browseBefore = await admin`SELECT count(*)::int AS n FROM "user"`;
const browseJournalBefore = await admin`SELECT to_regclass('drizzle.__drizzle_migrations') AS j`;

// --- clean ---
{
	const db = await recreate('postup_mig_clean');
	await execAll(db, [...mainTables, ...usersAndRows(false)]);
	await db.end();
	const result = await migrate('postup_mig_clean');
	const db2 = postgres(urlFor('postup_mig_clean'), { max: 1, onnotice() {} });
	const users = await db2`SELECT count(*)::int AS n FROM "user"`;
	const hashes = await db2`SELECT password_hash FROM "user" WHERE id = 'u1'`;
	const pw = await column(db2, 'user', 'password_hash');
	const ends = await db2`SELECT count(*)::int AS n FROM post WHERE ends_at IS NULL`;
	const buckets = await db2`
		SELECT c.relname FROM pg_class c
		JOIN pg_namespace n ON n.oid = c.relnamespace
		WHERE n.nspname = 'public' AND c.relkind = 'r'
		  AND c.relname IN ('rate_bucket','paid_cache','paid_spend')
		ORDER BY 1`;
	const pitch = await column(db2, 'project_status', 'pitch');
	const journal = await journalCount(db2);
	const status = await column(db2, 'post', 'status');
	await db2.end();
	const ok =
		result.code === 0 &&
		users[0].n === 4 &&
		hashes[0].password_hash === 'hash-maya' &&
		pw?.is_nullable === 'YES' &&
		ends[0].n === 0 &&
		buckets.length === 3 &&
		pitch?.udt_name === 'varchar' &&
		journal === 7 &&
		status?.udt_name === 'post_status' &&
		(await pageViewTables('postup_mig_clean')) &&
		(await mediaColumns('postup_mig_clean')) &&
		(await coverColumn('postup_mig_clean'));
	console.log('clean', ok ? 'ok' : 'FAIL', 'exit', result.code, 'journal', journal);
	if (!ok) fail('clean', result.out);
}

// --- drift: places-photos photo_ref + 20292fd agent tables, no pitch ---
if (!process.exitCode) {
	const db = await recreate('postup_mig_drift');
	await execAll(db, [...mainTables, ...usersAndRows(false), ...driftExtras]);
	await db.end();
	const result = await migrate('postup_mig_drift');
	const db2 = postgres(urlFor('postup_mig_drift'), { max: 1, onnotice() {} });
	const photo = await db2`SELECT photo_ref FROM place WHERE name = 'Drift Cafe'`;
	const places = await db2`SELECT count(*)::int AS n FROM place`;
	const cleared = await db2`SELECT count(*)::int AS n FROM place WHERE google_place_id IS NULL`;
	const keptIds =
		await db2`SELECT google_place_id FROM place WHERE google_place_id IS NOT NULL ORDER BY 1`;
	const doubledFks = await db2`
		SELECT c.conrelid::regclass::text AS t, a.attname, count(*)::int AS n FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		JOIN pg_namespace ns ON ns.oid = c.connamespace
		WHERE ns.nspname = 'public' AND c.contype = 'f'
		GROUP BY 1, 2 HAVING count(*) > 1`;
	const photoGone = await column(db2, 'place', 'photo_archived_at');
	const status = await db2`SELECT pitch, body FROM project_status`;
	const pitchCol = await column(db2, 'project_status', 'pitch');
	const tokens = await db2`SELECT count(*)::int AS n FROM agent_token`;
	const changes = await db2`SELECT count(*)::int AS n FROM project_change`;
	const owners = await db2`SELECT count(*)::int AS n FROM project WHERE user_id IS NOT NULL`;
	const fks = await db2`
		SELECT c.conname FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.post'::regclass AND c.contype = 'f' AND a.attname = 'place_id'`;
	const unique = await db2`
		SELECT c.conname FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.place'::regclass AND c.contype = 'u' AND a.attname = 'google_place_id'`;
	const keptName = await db2`
		SELECT 1 AS n FROM pg_constraint WHERE conname = 'post_place_id_place_id_fk'`;
	const goals = await db2`SELECT goals FROM post WHERE name = 'Coffee'`;
	const reviews = await db2`SELECT count(*)::int AS n FROM place_review`;
	const tags = await db2`SELECT count(*)::int AS n FROM place_tag`;
	const journal = await journalCount(db2);
	await db2.end();
	const ok =
		result.code === 0 &&
		photo.length === 1 &&
		photo[0].photo_ref === 'kept-photo' &&
		photoGone == null &&
		places[0].n === 8 &&
		cleared[0].n === 6 &&
		keptIds.map((r) => r.google_place_id).join(',') === 'g-drift,g-unique' &&
		result.out.includes('cleared place.google_place_id on 6 rows') &&
		doubledFks.length === 0 &&
		status.length === 1 &&
		status[0].pitch == null &&
		status[0].body === 'old status' &&
		pitchCol?.udt_name === 'varchar' &&
		pitchCol?.character_maximum_length === 60 &&
		tokens[0].n === 1 &&
		changes[0].n === 1 &&
		owners[0].n === 4 &&
		fks.length === 1 &&
		fks[0].conname === 'post_place_id_place_id_fk' &&
		keptName.length === 1 &&
		unique.length === 1 &&
		goals[0].goals === 'ship' &&
		reviews[0].n === 1 &&
		tags[0].n === 1 &&
		journal === 7 &&
		(await pageViewTables('postup_mig_drift')) &&
		(await mediaColumns('postup_mig_drift')) &&
		(await coverColumn('postup_mig_drift'));
	console.log(
		'drift',
		ok ? 'ok' : 'FAIL',
		'exit',
		result.code,
		'fk',
		fks.map((r) => r.conname).join(',') || 'none',
		'cleared',
		cleared[0].n,
		'journal',
		journal
	);
	if (!ok) fail('drift', result.out);
}

// --- prod: a database that already ran the earlier files, with live data. Only the new files run,
// additively, and a second run is a no-op. Production was at journal 2 before 0003 and is at 3 now.
const UNDO_0004 = [
	'ALTER TABLE agent_token DROP COLUMN label, DROP COLUMN auto_publish',
	'ALTER TABLE project_change DROP COLUMN edits, DROP COLUMN revisions, DROP COLUMN updated_at'
];
const UNDO_0003 = ['DROP TABLE page_view, page_view_recent'];
const UNDO_0007 = ['ALTER TABLE project DROP COLUMN cover_media'];
/** 0007: project.cover_media, nullable jsonb. Existing projects read as null (no cover set). */
async function coverColumn(name) {
	const db = postgres(urlFor(name), { max: 1, onnotice() {} });
	try {
		const cols = await db`
			SELECT column_name || ':' || udt_name || ':' || is_nullable AS c FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = 'project' AND column_name = 'cover_media'`;
		const set = await db`SELECT count(*)::int AS n FROM project WHERE cover_media IS NOT NULL`;
		return cols.map((r) => r.c).join(' ') === 'cover_media:jsonb:YES' && set[0].n === 0;
	} finally {
		await db.end();
	}
}
const UNDO_0006 = [
	'DROP TABLE media_upload',
	'ALTER TABLE project_status DROP COLUMN media, DROP COLUMN article',
	'ALTER TABLE project_change DROP COLUMN project_draft_id'
];
/** 0006: project_status.media/article, project_change.project_draft_id, media_upload. Old rows read as null. */
async function mediaColumns(name) {
	const db = postgres(urlFor(name), { max: 1, onnotice() {} });
	try {
		const cols = await db`
			SELECT table_name || '.' || column_name || ':' || udt_name || ':' || is_nullable AS c
			FROM information_schema.columns
			WHERE table_schema = 'public' AND ((table_name = 'project_status' AND column_name IN ('media', 'article'))
				OR (table_name = 'project_change' AND column_name = 'project_draft_id'))
			ORDER BY 1`;
		const t = await db`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'media_upload'`;
		const u = await db`SELECT 1 FROM pg_constraint WHERE conname = 'media_upload_key_unique'`;
		const old = await db`SELECT count(*)::int AS n FROM project_status WHERE media IS NOT NULL OR article IS NOT NULL`;
		return (
			cols.map((r) => r.c).join(' ') ===
				'project_change.project_draft_id:int4:YES project_status.article:text:YES project_status.media:jsonb:YES' &&
			t.length === 1 &&
			u.length === 1 &&
			old[0].n === 0
		);
	} finally {
		await db.end();
	}
}
const UNDO_0005 = [
	'DROP TABLE oauth_client, oauth_code, oauth_token, mcp_call',
	'ALTER TABLE agent_token DROP COLUMN client_id'
];

/** 0005: the four MCP OAuth tables and agent_token.client_id. */
async function mcpTables(db) {
	const rows = await db`
		SELECT table_name FROM information_schema.tables
		WHERE table_schema = 'public' AND table_name IN ('oauth_client', 'oauth_code', 'oauth_token', 'mcp_call') ORDER BY 1`;
	const col = await column(db, 'agent_token', 'client_id');
	const fk = await db`SELECT 1 FROM pg_constraint WHERE conname = 'oauth_code_user_id_user_id_fk'`;
	return (
		rows.map((r) => r.table_name).join(',') === 'mcp_call,oauth_client,oauth_code,oauth_token' &&
		col?.is_nullable === 'YES' &&
		fk.length === 1
	);
}

async function draftColumns(db) {
	const rows = await db`
		SELECT table_name || '.' || column_name || ':' || udt_name || ':' || is_nullable || ':' || coalesce(column_default, '') AS c
		FROM information_schema.columns
		WHERE table_schema = 'public' AND ((table_name = 'agent_token' AND column_name IN ('label', 'auto_publish'))
			OR (table_name = 'project_change' AND column_name IN ('edits', 'revisions', 'updated_at')))
		ORDER BY table_name, column_name`;
	return rows.map((r) => r.c).join(' ');
}
const DRAFT_COLUMNS =
	"agent_token.auto_publish:bool:NO:false agent_token.label:text:YES: project_change.edits:jsonb:YES: project_change.revisions:jsonb:NO:'[]'::jsonb project_change.updated_at:timestamptz:YES:";

async function prodCase(label, undo, startJournal) {
	const name = 'postup_mig_clean';
	const db = postgres(urlFor(name), { max: 1, onnotice() {} });
	// Back to production's state: undo the newer files and forget their journal rows.
	for (const stmt of undo) await db.unsafe(stmt);
	await db.unsafe(
		`DELETE FROM drizzle.__drizzle_migrations WHERE id IN (SELECT id FROM drizzle.__drizzle_migrations ORDER BY id DESC LIMIT ${(await journalCount(db)) - startJournal})`
	);
	await db.unsafe(
		`INSERT INTO rate_bucket (key, count, window_start) VALUES ('alert:surge:${label}', 1, now()) ON CONFLICT DO NOTHING`
	);
	await db.unsafe(
		`INSERT INTO agent_token (id, user_id, agent_session_id, scope, expires_at, created_at) VALUES ('tok-${label}', 'u1', 'sess-${label}', 'projects', now() + interval '1 day', now())`
	);
	await db.unsafe(
		`INSERT INTO project_change (user_id, agent_session_id, action, payload, created_at) VALUES ('u1', 'sess-${label}', 'create', '{"name":"Old draft"}'::jsonb, now())`
	);
	const counts = async () =>
		(
			await db`SELECT
				(SELECT count(*) FROM "user")::int AS u, (SELECT count(*) FROM post)::int AS p,
				(SELECT count(*) FROM project)::int AS pr, (SELECT count(*) FROM rate_bucket)::int AS rb,
				(SELECT count(*) FROM agent_token)::int AS tok, (SELECT count(*) FROM project_change)::int AS ch,
				(SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public')::int AS t`
		)[0];
	const before = await counts();
	const journalBefore = await journalCount(db);
	const first = await migrate(name);
	const after = await counts();
	const journalAfter = await journalCount(db);
	const [tok] = await db`SELECT label, auto_publish FROM agent_token WHERE id = ${'tok-' + label}`;
	const [ch] =
		await db`SELECT payload, edits, revisions, status FROM project_change WHERE agent_session_id = ${'sess-' + label}`;
	const cols = await draftColumns(db);
	const second = await migrate(name);
	const journalAgain = await journalCount(db);
	const mcpOk = await mcpTables(db);
	await db.end();
	const ok =
		journalBefore === startJournal &&
		first.code === 0 &&
		journalAfter === 7 &&
		['u', 'p', 'pr', 'rb', 'tok', 'ch'].every((k) => after[k] === before[k]) &&
		after.t === before.t + (startJournal === 2 ? 2 : 0) + (startJournal <= 4 ? 4 : 0) + (startJournal <= 5 ? 1 : 0) &&
		mcpOk &&
		(await mediaColumns(name)) &&
		(await coverColumn(name)) &&
		(await pageViewTables(name)) &&
		cols === DRAFT_COLUMNS &&
		tok?.label === null &&
		tok?.auto_publish === false &&
		ch?.payload?.name === 'Old draft' &&
		ch?.edits === null &&
		Array.isArray(ch?.revisions) &&
		ch.revisions.length === 0 &&
		ch?.status === 'pending' &&
		second.code === 0 &&
		journalAgain === 7;
	console.log(
		label,
		ok ? 'ok' : 'FAIL',
		'exit',
		first.code,
		'journal',
		journalBefore,
		'->',
		journalAfter,
		'rerun',
		second.code
	);
	if (!ok) fail(label, `${cols}\n${first.out}${second.out}`);
}

if (!process.exitCode)
	await prodCase('prod-before-views', [...UNDO_0007, ...UNDO_0006, ...UNDO_0005, ...UNDO_0004, ...UNDO_0003], 2);
if (!process.exitCode) await prodCase('prod-after-views', [...UNDO_0007, ...UNDO_0006, ...UNDO_0005, ...UNDO_0004], 3);
if (!process.exitCode) await prodCase('prod-after-drafts', [...UNDO_0007, ...UNDO_0006, ...UNDO_0005], 4);
if (!process.exitCode) await prodCase('prod-after-media', [...UNDO_0007, ...UNDO_0006], 5);
if (!process.exitCode) await prodCase('prod-now', UNDO_0007, 6);

// --- duplicate google_place_id on a place a post uses rolls back ---
if (!process.exitCode) {
	const db = await recreate('postup_mig_dup');
	await execAll(db, [...mainTables, ...usersAndRows(false), ...dupExtras]);
	await db.end();
	const result = await migrate('postup_mig_dup');
	const db2 = postgres(urlFor('postup_mig_dup'), { max: 1, onnotice() {} });
	const places = await db2`SELECT google_place_id, photo_ref FROM place ORDER BY name`;
	const pitch = await column(db2, 'project_status', 'pitch');
	const body = await db2`SELECT body FROM project_status`;
	const unique = await db2`
		SELECT count(*)::int AS n FROM pg_constraint c
		JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
		WHERE c.conrelid = 'public.place'::regclass AND c.contype = 'u' AND a.attname = 'google_place_id'`;
	const journal = await journalCount(db2);
	const rate = await db2`SELECT to_regclass('public.rate_bucket') AS t`;
	const dupEnds = await column(db2, 'post', 'ends_at');
	await db2.end();
	const ok =
		result.code !== 0 &&
		result.out.includes(
			'place.google_place_id has duplicate values on 1 place rows that a post, review or tag uses'
		) &&
		places.length === 2 &&
		places.every((p) => p.google_place_id === 'dup-g' && p.photo_ref === 'kept-photo') &&
		pitch == null &&
		body[0].body === 'keep me' &&
		unique[0].n === 0 &&
		(journal === null || journal === 0) &&
		rate[0].t == null &&
		dupEnds == null;
	console.log('dup', ok ? 'ok' : 'FAIL', 'exit', result.code, 'journal', journal);
	if (!ok) fail('dup', result.out);
}

// --- wrong type: project_status.pitch is text, table has rows ---
if (!process.exitCode) {
	const db = await recreate('postup_mig_badtype');
	await execAll(db, [
		...mainTables,
		...usersAndRows(false),
		`CREATE TABLE project_status (
			id serial PRIMARY KEY,
			project_id integer NOT NULL REFERENCES project(id),
			pitch text,
			title text,
			body text NOT NULL,
			occurred_at timestamptz NOT NULL,
			created_at timestamptz NOT NULL DEFAULT now()
		)`,
		`INSERT INTO project_status (project_id, pitch, body, occurred_at)
			VALUES ((SELECT id FROM project LIMIT 1), 'a long pitch', 'keep me', now())`
	]);
	await db.end();
	const result = await migrate('postup_mig_badtype');
	const db2 = postgres(urlFor('postup_mig_badtype'), { max: 1, onnotice() {} });
	const rows = await db2`SELECT pitch, body FROM project_status`;
	const ends = await column(db2, 'post', 'ends_at');
	const journal = await journalCount(db2);
	await db2.end();
	const ok =
		result.code !== 0 &&
		result.out.includes('project_status.pitch is text, expected varchar') &&
		rows.length === 1 &&
		rows[0].body === 'keep me' &&
		ends == null &&
		(journal === null || journal === 0);
	console.log('badtype', ok ? 'ok' : 'FAIL', 'exit', result.code, 'journal', journal);
	if (!ok) fail('badtype', result.out);
}

const browseAfter = await admin`SELECT count(*)::int AS n FROM "user"`;
const browseJournalAfter = await admin`SELECT to_regclass('drizzle.__drizzle_migrations') AS j`;
const browseSame =
	browseBefore[0].n === browseAfter[0].n && browseJournalBefore[0].j === browseJournalAfter[0].j;
console.log('browsing', browseSame ? 'unchanged' : 'CHANGED', 'users', browseAfter[0].n);
if (!browseSame) process.exitCode = 1;

await admin.end();
if (process.exitCode) process.exit(process.exitCode);
console.log('proof ok');
