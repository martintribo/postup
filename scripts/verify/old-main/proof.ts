/**
 * Old main (684fb0d) on the migrated schema: its own schema.ts and the exact queries from its
 * routes (home read, post create/delete, password register/login, session create/validate/renew),
 * through both drivers it can run on. Local scratch database only.
 *   git show 684fb0d:src/lib/server/db/schema.ts > scripts/verify/old-main/schema.ts
 *   node scripts/verify/old-main/proof.ts postup_mig_<name> http://127.0.0.1:<PG port - 1000>/sql
 */
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-http';
import { neon, neonConfig } from '@neondatabase/serverless';
import postgres from 'postgres';
import { desc, eq, sql } from 'drizzle-orm';
import * as table from './schema.ts';
import { readHub } from '../hub-env.mjs';

const [dbName, endpoint] = process.argv.slice(2);
if (!/^postup_mig_/.test(dbName)) throw new Error('scratch database only');
const url = `postgres://postup:postup@127.0.0.1:${readHub(process.cwd()).pg}/${dbName}`;
neonConfig.fetchEndpoint = () => endpoint;
const drivers = {
	'postgres-js': drizzlePg(postgres(url, { max: 1, onnotice() {} }), { schema: table }),
	'neon-http': drizzleNeon(neon(url), { schema: table })
};
const DAY = 86400e3;
const created: number[] = [];
let failed = 0;

for (const [name, db] of Object.entries(drivers)) {
	const step = async (label: string, run: () => Promise<unknown>) => {
		try {
			const out = await run();
			console.log(`${name} ok   ${label}${out === undefined ? '' : ` -> ${JSON.stringify(out)}`}`);
		} catch (e) {
			failed++;
			console.log(`${name} FAIL ${label}: ${String((e as { cause?: Error }).cause?.message ?? e).slice(0, 200)}`);
		}
	};
	const lat = 34.0522;
	const lng = -118.2437;
	const tag = `${name}-${Date.now()}`;

	// routes/+page.server.ts load: getActivePosts and the active projects
	const activePosts = () =>
		db
			.select()
			.from(table.post)
			.where(
				sql`${table.post.startTime} + (${table.post.hours} || ' hours')::interval > now() AND (3959 * acos(cos(radians(${lat})) * cos(radians(${table.post.latitude})) * cos(radians(${table.post.longitude}) - radians(${lng})) + sin(radians(${lat})) * sin(radians(${table.post.latitude})))) <= ${200}`
			)
			.orderBy(desc(table.post.createdAt));
	await step('home: active posts', async () => (await activePosts()).length);
	await step('home: active projects', async () =>
		(await db.select().from(table.project).where(eq(table.project.active, true)).orderBy(desc(table.project.createdAt))).length
	);

	// actions.create
	let postId = 0;
	await step('create post', async () => {
		const [row] = await db
			.insert(table.post)
			.values({ name: `old ${tag}`, activity: 'old main', location: 'Bean', latitude: lat, longitude: lng, hours: 2, neighborhood: 'Downtown', locality: 'LA', district: null, sessionId: `anon-${tag}` })
			.returning();
		postId = row.id;
		created.push(row.id);
		return { id: row.id, startTime: row.startTime instanceof Date };
	});
	await step('home sees the new post', async () => (await activePosts()).some((p) => p.id === postId));

	// login register: user + session
	const userId = `old-${tag}`.slice(0, 30);
	const sessionId = `sess-${tag}`;
	await step('register user (password)', () => db.insert(table.user).values({ id: userId, username: `old_${Date.now()}_${name.length}`, passwordHash: 'argon2-hash' }));
	await step('create session', () => db.insert(table.session).values({ id: sessionId, userId, expiresAt: new Date(Date.now() + 30 * DAY) }));
	await step('validate session (join user)', async () => {
		const [r] = await db
			.select({ user: { id: table.user.id, username: table.user.username }, session: table.session })
			.from(table.session)
			.innerJoin(table.user, eq(table.session.userId, table.user.id))
			.where(eq(table.session.id, sessionId));
		return !!r && r.user.id === userId;
	});
	await step('renew session', () => db.update(table.session).set({ expiresAt: new Date(Date.now() + 30 * DAY) }).where(eq(table.session.id, sessionId)));
	await step('login: read user and hash', async () => {
		const [u] = await db.select().from(table.user).where(eq(table.user.id, userId));
		return u.passwordHash === 'argon2-hash';
	});
	await step('logout: delete session', () => db.delete(table.session).where(eq(table.session.id, sessionId)));

	// actions.delete on a second post
	await step('delete post', async () => {
		const [row] = await db.insert(table.post).values({ name: 'tmp', activity: 'tmp', location: 'tmp', latitude: lat, longitude: lng, hours: 1, sessionId: `anon-${tag}` }).returning();
		await db.delete(table.post).where(eq(table.post.id, row.id));
		return (await db.select().from(table.post).where(eq(table.post.id, row.id))).length === 0;
	});
}

console.log('created post ids', created.join(','));
console.log(failed ? `FAILED ${failed}` : 'old main ok on both drivers');
process.exit(failed ? 1 : 0);
