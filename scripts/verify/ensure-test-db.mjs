/**
 * Create the empty postup_test database on this worktree's Postgres.
 * Connects to database postup. Does not push a schema and does not print URLs.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { readHub } from './hub-env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function refuse(url) {
	if (!url) throw new Error('ensure-test-db: browsing database URL is missing');
	if (/neon\.tech|neon\.build/i.test(url)) throw new Error('ensure-test-db: refusing Neon');
	let parsed;
	try {
		parsed = new URL(url);
	} catch {
		throw new Error('ensure-test-db: browsing database URL is not a URL');
	}
	if (parsed.hostname !== '127.0.0.1') throw new Error('ensure-test-db: host must be 127.0.0.1');
	if (parsed.pathname !== '/postup') throw new Error('ensure-test-db: database must be postup');
}

async function createViaSql(adminUrl) {
	const sql = postgres(adminUrl, { max: 1, connect_timeout: 5 });
	try {
		const rows = await sql`select 1 as ok from pg_database where datname = 'postup_test'`;
		if (rows.length) return;
		await sql.unsafe('CREATE DATABASE postup_test');
	} finally {
		await sql.end({ timeout: 2 });
	}
}

function createViaDocker() {
	const id = process.env.AGENT_HUB_WORKTREE_ID || path.basename(root);
	execFileSync(
		'docker',
		[
			'compose',
			'-p',
			`postup-wt-${id}`,
			'-f',
			'docker-compose.hub.yml',
			'exec',
			'-T',
			'db',
			'psql',
			'-U',
			'postup',
			'-d',
			'postup',
			'-v',
			'ON_ERROR_STOP=1',
			'-c',
			"SELECT 'exists' FROM pg_database WHERE datname = 'postup_test'"
		],
		{ cwd: root, stdio: ['ignore', 'pipe', 'inherit'] }
	);
	// CREATE DATABASE cannot run inside a transaction. psql -c is one statement.
	try {
		execFileSync(
			'docker',
			[
				'compose',
				'-p',
				`postup-wt-${id}`,
				'-f',
				'docker-compose.hub.yml',
				'exec',
				'-T',
				'db',
				'psql',
				'-U',
				'postup',
				'-d',
				'postup',
				'-v',
				'ON_ERROR_STOP=1',
				'-c',
				'CREATE DATABASE postup_test'
			],
			{ cwd: root, stdio: 'inherit' }
		);
	} catch (err) {
		const text = String(err.stderr || err.message || err);
		if (!/already exists/i.test(text)) throw err;
	}
}

const hub = readHub(root);
refuse(hub.adminUrl);
try {
	await createViaSql(hub.adminUrl);
} catch (err) {
	const text = String(err.message || err);
	if (/transaction/i.test(text) || /CREATE DATABASE/i.test(text)) {
		createViaDocker();
	} else if (/already exists/i.test(text)) {
		// raced with another starter
	} else {
		throw err;
	}
}
console.log('postup_test database ready');
