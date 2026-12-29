/**
 * Local proof for docs/prod-cleanup.md. Builds postup_mig_cleanup from the migrated
 * production-shaped fixture (postup_mig_drift, from prove-migrate.mjs), adds rows shaped like
 * production's (014 dumps), and runs the doc's SQL blocks exactly as written.
 * Local scratch database only.
 *   node scripts/verify/prod-cleanup.mjs
 */
import fs from 'node:fs';
import postgres from 'postgres';
import { readHub } from './hub-env.mjs';

const hub = readHub(process.cwd());
const base = `postgres://postup:postup@127.0.0.1:${hub.pg}`;
const doc = fs.readFileSync('docs/prod-cleanup.md', 'utf8');
const blocks = [...doc.matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1]);
const [summary, detail, deleteTest, deleteDemo] = blocks;
let failed = 0;
const check = (label, ok, extra = '') => {
	console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${extra ? ` ${extra}` : ''}`);
	if (!ok) failed++;
};

const classify = (b) => b.slice(0, b.indexOf('-- CLASSIFY END'));
check('4 sql blocks', blocks.length === 4);
check(
	'classification identical in every block',
	blocks.every((b) => classify(b) === classify(blocks[0]))
);

const admin = postgres(`${base}/postup`, { max: 1, onnotice() {} });
await admin.unsafe(
	`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('postup_mig_cleanup', 'postup_mig_drift') AND pid <> pg_backend_pid()`
);
await admin.unsafe('DROP DATABASE IF EXISTS postup_mig_cleanup');
await admin.unsafe('CREATE DATABASE postup_mig_cleanup TEMPLATE postup_mig_drift');
await admin.end();
const db = postgres(`${base}/postup_mig_cleanup`, { max: 1, onnotice() {} });

// Production's accounts (014), plus Martin after he signs in.
const users = [
	'agenttest1778522913x',
	'agt1778533068',
	'martintest',
	'sb1778651827',
	'agenttest1778522901',
	'curltest',
	'curltest2',
	'demouser',
	'fixeduser',
	'fixeduser2',
	'freshuser',
	'newuser2',
	'tailscaleuser',
	'test',
	'test2',
	'testuser',
	'martintribo'
];
for (const u of users)
	await db`insert into "user" (id, username, password_hash) values (${'id-' + u}, ${u}, 'h')`;
await db`insert into oauth_account (provider, provider_user_id, user_id, created_at) values ('google', 'g-martin', 'id-martintribo', now())`;
for (const u of ['agt1778533068', 'sb1778651827', 'martintest', 'martintribo', 'fixeduser']) {
	await db`insert into session (id, user_id, expires_at) values (${'sess-' + u}, ${'id-' + u}, now() + interval '1 day')`;
}
const tokens = {
	agenttest1778522913x: 1,
	agt1778533068: 2,
	martintest: 5,
	sb1778651827: 2,
	agenttest1778522901: 1
};
for (const [u, n] of Object.entries(tokens)) {
	for (let i = 0; i < n; i++)
		await db`insert into agent_token (id, user_id, agent_session_id, expires_at, created_at) values (${`tok-${u}-${i}`}, ${'id-' + u}, ${'as-' + u}, now() + interval '1 day', now())`;
}
// MCP OAuth (drizzle/0005): a test user's pending code, tokens and call counts, and Martin's.
for (const u of ['agt1778533068', 'martintribo']) {
	await db`insert into oauth_code (id, client_id, user_id, redirect_uri, code_challenge, scope, expires_at) values (${'code-' + u}, 'mcp_c', ${'id-' + u}, 'http://127.0.0.1:1/cb', 'x', 'drafts', now() + interval '10 minutes')`;
	await db`insert into oauth_token (id, agent_session_id, kind, expires_at, created_at) values (${'at-' + u}, ${'as-' + u}, 'access', now() + interval '1 hour', now())`;
	await db`insert into mcp_call (day, agent_session_id, tool, count) values (current_date, ${'as-' + u}, 'list_drafts', 3)`;
}
// Update media (drizzle/0006): a test user's upload row and Martin's. The files stay in R2.
for (const u of ['agt1778533068', 'martintribo'])
	await db`insert into media_upload (id, user_id, key, kind, content_type, size, status, created_at) values (${'mu-' + u}, ${'id-' + u}, ${'media/cleanup-' + u + '-aaaaaaaaaaaa.png'}, 'image', 'image/png', 10, 'ready', now())`;
await db`insert into agent_token (id, user_id, agent_session_id, expires_at, created_at, client_id) values ('grant-martin', 'id-martintribo', 'as-martintribo', now() + interval '1 day', now(), 'mcp_c')`;
const project = async (name, userId) =>
	(
		await db`insert into project (name, type, short_description, description, created_at, updated_at, user_id) values (${name}, 'software', 's', 'd', now(), now(), ${userId}) returning id`
	)[0].id;
const demo = {};
for (const n of [
	'Neighborhood Garden App',
	'Open Mic Finder',
	'Bike Co-op Toolkit',
	'Sunset Timelapse Bot',
	'Quiet Spaces Map'
])
	demo[n] = await project(n, null);
const roundTrip = await project('Round-trip project', 'id-agenttest1778522913x');
const starFox = await project('Star Fox 64 mod', 'id-martintribo'); // after docs/data-fixes.md
const e2e = await project('E2E Project', 'id-agt1778533068');
const blog = await project('Blogpost Test', 'id-sb1778651827');
const ownerlessTest = await project('Test project', null);
for (let i = 0; i < 5; i++)
	await db`insert into project_status (project_id, body, occurred_at, created_at) values (${starFox}, ${'real update ' + i}, now(), now())`;
await db`insert into project_status (project_id, body, occurred_at, created_at) values (${e2e}, 'e2e update', now(), now())`;
for (let i = 0; i < 14; i++)
	await db`insert into project_change (user_id, agent_session_id, action, target_project_id, payload, created_at) values ('id-martintribo', 'as-m', 'edit', ${starFox}, '{}'::jsonb, now())`;
for (const [u, p] of [
	['agenttest1778522913x', roundTrip],
	['agt1778533068', e2e],
	['sb1778651827', blog],
	['agenttest1778522901', null]
]) {
	await db`insert into project_change (user_id, agent_session_id, action, target_project_id, payload, created_at) values (${'id-' + u}, 'as', 'create', ${p}, '{}'::jsonb, now())`;
}
const post = async (name, activity, extra = {}) =>
	(
		await db`insert into post (name, activity, location, latitude, longitude, hours, created_at, start_time, user_id, session_id, project_id)
		values (${name}, ${activity}, 'Bean', 34, -118.4, 2, now(), now(), ${extra.user ?? null}, ${extra.session ?? null}, ${extra.project ?? null}) returning id`
	)[0].id;
const realLegacy = await post('Maya', 'sketching levels');
const testName = await post('Test', 'testing the form');
const smoke = await post('Agent', 'smoke run');
const inTestSession = await post('Sam', 'writing', { session: 'sess-sb1778651827' });
const realOnTestProject = await post('Lee', 'pairing', { user: 'id-martintribo', project: e2e });
const martinPost = await post('Martin', 'building PostUp', {
	user: 'id-martintribo',
	project: starFox
});
await db`insert into follow (follower_id, target_type, target_id, created_at) values ('id-test', 'user', 'id-martintribo', now()), ('id-martintribo', 'project', ${String(starFox)}, now())`;
await db`insert into notification (user_id, type, actor_id, body, created_at) values ('id-martintribo', 'follow', 'id-test', 'test followed you', now())`;
await db`insert into place (name, address, latitude, longitude, created_by, created_at, updated_at) values ('Cafe by agent', '1 A St', 34, -118, 'id-agt1778533068', now(), now()), ('Test Cafe', '2 B St', 34, -118, null, now(), now())`;

const counts = async () =>
	Object.fromEntries(
		(await db.unsafe(summary)).map((r) => [`${r.tbl}.${r.class}`, Number(r.rows)])
	);
const before = await counts();
const rows = await db.unsafe(detail);
const idsOf = (tbl, cls) =>
	rows
		.filter((r) => r.tbl === tbl && r.class === cls)
		.map((r) => r.label)
		.sort();
check(
	'test users',
	JSON.stringify(idsOf('user', 'test')) ===
		JSON.stringify([
			'agenttest1778522901',
			'agenttest1778522913x',
			'agt1778533068',
			'curltest',
			'curltest2',
			'demouser',
			'sb1778651827',
			'test',
			'test2',
			'testuser'
		]),
	JSON.stringify(idsOf('user', 'test'))
);
check(
	'review users',
	JSON.stringify(
		rows
			.filter((r) => r.tbl === 'user' && r.reason.startsWith('review'))
			.map((r) => r.label)
			.sort()
	) ===
		JSON.stringify([
			'fixeduser',
			'fixeduser2',
			'freshuser',
			'martintest',
			'newuser2',
			'tailscaleuser'
		])
);
check(
	'test projects',
	JSON.stringify(idsOf('project', 'test')) ===
		JSON.stringify(['Blogpost Test', 'E2E Project', 'Round-trip project', 'Test project']),
	JSON.stringify(idsOf('project', 'test'))
);
check('demo projects', idsOf('project', 'demo').length === 5);
check(
	'Star Fox is real',
	before['project.real'] === 6,
	`real projects ${before['project.real']} (Star Fox + the fixture's 5)`
);
check(
	'test posts',
	rows.filter((r) => r.tbl === 'post' && r.class === 'test').length === 3,
	JSON.stringify(rows.filter((r) => r.tbl === 'post' && r.class === 'test').map((r) => r.label))
);
check(
	'cafes flagged, not test',
	rows.filter((r) => r.tbl === 'place').length === 2 &&
		!rows.some((r) => r.tbl === 'place' && r.class !== 'reference')
);

const [del] = await db.unsafe(deleteTest);
console.log('2a result', JSON.stringify(del));
check(
	'2a users and projects',
	Number(del.users) === 10 && Number(del.projects) === 4 && Number(del.posts) === 3
);
check(
	'2a real post unlinked, cafe kept',
	Number(del.real_posts_unlinked) === 1 && Number(del.cafes_created_by_cleared) === 1
);
const mid = await counts();
check('no test rows left', !Object.keys(mid).some((k) => k.endsWith('.test')), JSON.stringify(mid));
for (const k of Object.keys(before).filter(
	(k) => k.endsWith('.real') || k.endsWith('.reference') || k.endsWith('.demo')
)) {
	const expected = k === 'post.real' ? before[k] : before[k];
	check(`${k} unchanged`, mid[k] === expected, `${before[k]} -> ${mid[k]}`);
}
const [m] =
	await db`select (select count(*)::int from project_status where project_id = ${starFox}) s, (select count(*)::int from project_change where target_project_id = ${starFox}) c,
	(select project_id from post where id = ${realOnTestProject}) unlinked, (select count(*)::int from post where id in (${realLegacy}, ${martinPost}, ${realOnTestProject})) kept,
	(select count(*)::int from place where name in ('Cafe by agent', 'Test Cafe')) cafes`;
check('Star Fox updates and changes kept', m.s === 5 && m.c === 14);
check('real posts kept', m.kept === 3 && m.unlinked === null);
check('cafes kept', m.cafes === 2);
const [o] = await db`select (select array_agg(user_id order by user_id) from oauth_code) codes,
	(select array_agg(agent_session_id order by agent_session_id) from oauth_token) tokens,
	(select array_agg(agent_session_id order by agent_session_id) from mcp_call) calls`;
check(
	"MCP rows of test users gone, Martin's kept",
	JSON.stringify(o) ===
		JSON.stringify({
			codes: ['id-martintribo'],
			tokens: ['as-martintribo'],
			calls: ['as-martintribo']
		}),
	JSON.stringify(o)
);
const [mu] = await db`select array_agg(user_id order by user_id) users from media_upload`;
check("media uploads of test users gone, Martin's kept", JSON.stringify(mu.users) === JSON.stringify(['id-martintribo']), JSON.stringify(mu));
check('2a counts media uploads', Number(del.media_uploads) === 1, JSON.stringify(del));
const [again] = await db.unsafe(deleteTest);
check(
	'2a rerun deletes nothing',
	Object.values(again).every((v) => Number(v) === 0)
);

const [d2] = await db.unsafe(deleteDemo);
console.log('2b result', JSON.stringify(d2));
check('2b removes the 5 demo projects', Number(d2.demo_projects) === 5);
const after = await counts();
check(
	'post-check: no test or demo rows',
	!Object.keys(after).some((k) => k.endsWith('.test') || k.endsWith('.demo'))
);
check(
	'post-check: real users',
	after['user.real'] === before['user.real'],
	`${after['user.real']}`
);
void [testName, smoke, inTestSession, ownerlessTest, demo];

await db.end();
console.log(failed ? `FAILED ${failed}` : 'prod cleanup proof ok');
process.exit(failed ? 1 : 0);
