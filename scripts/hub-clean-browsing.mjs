/**
 * Delete test users and their posts from the browsing database (name postup).
 * Keeps user ids seed-maya and seed-sam, and the user whose username is exactly martin.
 * Keeps posts owned by those users and the seed post session_id seed-fake-live.
 * Refuses Neon, any host other than 127.0.0.1, and any database name other than postup.
 * Reads .env.local only, so a shell DATABASE_URL cannot aim this at postup_test.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { parseEnvFile } from './verify/hub-env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = parseEnvFile(path.join(root, '.env.local'));
const url = env.DATABASE_URL || '';

if (!url) {
	console.error('hub-clean-browsing: DATABASE_URL missing from .env.local');
	process.exit(1);
}
if (/neon\.tech|neon\.build/i.test(url)) {
	console.error('hub-clean-browsing: refusing Neon');
	process.exit(1);
}
let parsed;
try {
	parsed = new URL(url);
} catch {
	console.error('hub-clean-browsing: DATABASE_URL in .env.local is not a URL');
	process.exit(1);
}
if (parsed.hostname !== '127.0.0.1') {
	console.error('hub-clean-browsing: host must be 127.0.0.1');
	process.exit(1);
}
if (parsed.pathname !== '/postup') {
	console.error('hub-clean-browsing: database name must be postup');
	process.exit(1);
}

const expectedFk = new Set([
	'oauth_account.user_id',
	'session.user_id',
	'place.created_by',
	'place_review.user_id',
	'post.user_id',
	'project.user_id',
	'agent_token.user_id',
	'project_change.user_id',
	'join_request.user_id',
	'notification.user_id',
	'notification.actor_id',
	'message.user_id',
	'chat_read.user_id',
	'report.reporter_id',
	'block.blocker_id',
	'block.blocked_id',
	'device_token.user_id',
	'follow.follower_id'
]);

const sql = postgres(url, { max: 1, connect_timeout: 5 });
try {
	const fks = await sql`
		select c.conrelid::regclass::text as tbl, a.attname as col
		from pg_constraint c
		join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
		where c.confrelid = '"user"'::regclass and c.contype = 'f'`;
	const unknown = [];
	for (const row of fks) {
		const bare = String(row.tbl).replaceAll('"', '').split('.').pop();
		const key = `${bare}.${row.col}`;
		if (!expectedFk.has(key)) unknown.push(key);
	}
	if (unknown.length) {
		console.error(`hub-clean-browsing: unexpected user foreign keys: ${unknown.join(', ')}`);
		process.exit(1);
	}

	const beforeUsers = await sql`select count(*)::int as n from "user"`;
	const beforeLive = await sql`select count(*)::int as n from post where status = 'live'`;

	const deleted = await sql.begin(async (tx) => {
		await tx.unsafe(`
			create temp table keep_user (id text primary key) on commit drop;
			insert into keep_user (id)
			select id from "user"
			where id in ('seed-maya', 'seed-sam') or username = 'martin';

			create temp table keep_post (id integer primary key) on commit drop;
			insert into keep_post (id)
			select id from post
			where session_id = 'seed-fake-live'
			   or user_id in (select id from keep_user);

			create temp table drop_project (id integer primary key) on commit drop;
			insert into drop_project (id)
			select id from project
			where user_id is not null
			  and user_id not in (select id from keep_user);
		`);
		const counts = {};
		const del = async (label, query) => {
			const rows = await query;
			counts[label] = typeof rows.count === 'number' ? rows.count : 0;
		};
		await del('message', tx`delete from message where post_id not in (select id from keep_post) or user_id not in (select id from keep_user)`);
		await del('chat_read', tx`delete from chat_read where post_id not in (select id from keep_post) or user_id not in (select id from keep_user)`);
		await del('join_request', tx`delete from join_request where post_id not in (select id from keep_post) or user_id not in (select id from keep_user)`);
		await del(
			'notification',
			tx`delete from notification
				where user_id not in (select id from keep_user)
				   or (actor_id is not null and actor_id not in (select id from keep_user))
				   or (post_id is not null and post_id not in (select id from keep_post))`
		);
		await del(
			'follow',
			tx`delete from follow
				where follower_id not in (select id from keep_user)
				   or (target_type = 'user' and target_id not in (select id from keep_user))
				   or (target_type = 'project' and target_id in (select id::text from drop_project))`
		);
		await del(
			'block',
			tx`delete from block where blocker_id not in (select id from keep_user) or blocked_id not in (select id from keep_user)`
		);
		await del('report', tx`delete from report where reporter_id not in (select id from keep_user)`);
		await del('device_token', tx`delete from device_token where user_id not in (select id from keep_user)`);
		await del('session', tx`delete from session where user_id not in (select id from keep_user)`);
		await del('oauth_account', tx`delete from oauth_account where user_id not in (select id from keep_user)`);
		await del('agent_token', tx`delete from agent_token where user_id not in (select id from keep_user)`);
		await del(
			'project_change',
			tx`delete from project_change
				where user_id not in (select id from keep_user)
				   or target_project_id in (select id from drop_project)`
		);
		await del('project_status', tx`delete from project_status where project_id in (select id from drop_project)`);
		await tx`update post set project_id = null where project_id in (select id from drop_project)`;
		await del('post', tx`delete from post where id not in (select id from keep_post)`);
		await del('project', tx`delete from project where id in (select id from drop_project)`);
		await tx`update place set created_by = null where created_by is not null and created_by not in (select id from keep_user)`;
		await del(
			'place_review',
			tx`delete from place_review where user_id is not null and user_id not in (select id from keep_user)`
		);
		await del('user', tx`delete from "user" where id not in (select id from keep_user)`);
		const kept = await tx`select username from "user" order by username`;
		return { counts, kept: kept.map((row) => row.username) };
	});

	console.log(
		`hub-clean-browsing: database postup on 127.0.0.1:${parsed.port} users ${beforeUsers[0].n} live-posts ${beforeLive[0].n}`
	);
	console.log(`hub-clean-browsing: kept users ${deleted.kept.join(', ') || '(none)'}`);
	const summary = Object.entries(deleted.counts)
		.filter(([, n]) => n > 0)
		.map(([k, n]) => `${k}=${n}`)
		.join(' ');
	console.log(`hub-clean-browsing: deleted ${summary || '(nothing)'}`);
} finally {
	await sql.end({ timeout: 2 });
}

execFileSync(process.execPath, ['scripts/seed-fake.mjs'], {
	cwd: root,
	env: { ...process.env, DATABASE_URL: url },
	stdio: 'inherit'
});
console.log('hub-clean-browsing: reseeded');
