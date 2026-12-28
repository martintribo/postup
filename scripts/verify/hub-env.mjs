/**
 * Ports and database names for one PostUp worktree.
 * Browsing hub: PORT and database postup (Martin).
 * Test hub: PORT+1000 and database postup_test (e2e, FLOW_REPLAY, drive.mjs).
 * Never print the returned URLs.
 */
import fs from 'node:fs';
import path from 'node:path';

export function parseEnvFile(file) {
	const out = {};
	if (!fs.existsSync(file)) return out;
	for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
		const s = line.trim();
		if (!s || s.startsWith('#') || !s.includes('=')) continue;
		const i = s.indexOf('=');
		let v = s.slice(i + 1).trim();
		if (v.length >= 2 && (v[0] === '"' || v[0] === "'") && v[0] === v.at(-1)) v = v.slice(1, -1);
		out[s.slice(0, i).trim()] = v;
	}
	return out;
}

function num(value, label) {
	const n = Number(value);
	if (!Number.isInteger(n) || n <= 0) throw new Error(`hub env: ${label} is not a port`);
	return n;
}

export function readHub(root) {
	const env = parseEnvFile(path.join(root, '.env.local'));
	const port = num(env.PORT || process.env.PORT || 15018, 'PORT');
	const pg = num(env.HUB_PG_PORT || 25000 + port - 15000, 'HUB_PG_PORT');
	const testPort = num(process.env.TEST_PORT || env.TEST_PORT || port + 1000, 'TEST_PORT');
	// The fake ntfy server e2e/activity-alerts.test.ts starts (25018 -> 23018). Nothing listens there otherwise.
	const ntfyPort = num(env.HUB_NTFY_PORT || pg - 2000, 'HUB_NTFY_PORT');
	const host = '127.0.0.1';
	const browserUrl = `postgres://postup:postup@${host}:${pg}/postup`;
	const testUrl = `postgres://postup:postup@${host}:${pg}/postup_test`;
	return {
		env,
		port,
		pg,
		testPort,
		ntfyPort,
		browserUrl,
		testUrl,
		adminUrl: browserUrl,
		browseOrigin: `http://${host}:${port}`,
		testOrigin: `http://${host}:${testPort}`
	};
}

/** Env for a Playwright webServer. Overrides a shell that sourced the browsing URL. */
export function testServerEnv(hub) {
	return {
		...process.env,
		DATABASE_URL: hub.testUrl,
		HOST: '127.0.0.1',
		PORT: String(hub.testPort),
		OAUTH_MOCK: '1',
		ADMIN_USERNAMES: process.env.ADMIN_USERNAMES || 'martin,adminmock',
		...alertEnv(hub),
		...neonHttpEnv(hub)
	};
}

/**
 * Operator alerts go to a local fake ntfy, never ntfy.sh. Outside e2e/activity-alerts.test.ts nothing
 * listens on that port, so the pushes fail fast and are dropped, as a down ntfy would be.
 */
export function alertEnv(hub) {
	return {
		NTFY_URL: `http://127.0.0.1:${hub.ntfyPort}`,
		NTFY_TOPIC: 'postup-e2e',
		NTFY_TOKEN: '',
		CRON_SECRET: 'e2e-cron-secret',
		ALERT_ORIGIN: 'https://postup.now'
	};
}

/**
 * E2E_DB_DRIVER=neon-http: the test server uses drizzle-orm/neon-http (what Vercel runs) through
 * the local proxy from scripts/verify/neon-http-proxy.sh. Tests keep DATABASE_URL for direct SQL.
 */
export function neonHttpEnv(hub) {
	if (process.env.E2E_DB_DRIVER !== 'neon-http') return {};
	return {
		DB_DRIVER: 'neon-http',
		NEON_FETCH_ENDPOINT: process.env.NEON_FETCH_ENDPOINT || `http://127.0.0.1:${hub.pg - 1000}/sql`
	};
}
