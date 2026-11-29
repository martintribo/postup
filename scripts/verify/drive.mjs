#!/usr/bin/env node
/**
 * Drive the PostUp hub the way a person does.
 *
 *   node scripts/verify/drive.mjs doctor
 *   node scripts/verify/drive.mjs launch
 *   node scripts/verify/drive.mjs sign-in --run RUN --id ID --name "Name" --viewport phone
 *   node scripts/verify/drive.mjs goto --run RUN --path /?mode=live
 *   node scripts/verify/drive.mjs wait --run RUN --role link --name "Maya Chen"
 *   node scripts/verify/drive.mjs click --run RUN --testid post-submit
 *   node scripts/verify/drive.mjs fill --run RUN --selector "input[name=activity]" --value "Sketching"
 *   node scripts/verify/drive.mjs snapshot --run RUN --name home.aria.txt
 *   node scripts/verify/drive.mjs screenshot --run RUN --name home.png
 *   node scripts/verify/drive.mjs api --run RUN --path /api/home --name home.json
 *   node scripts/verify/drive.mjs cleanup --run RUN
 *
 * Evidence stays in .hub/verify/evidence/<run>/. Cleanup never deletes it.
 * Values of API keys are never printed.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { chromium } from 'playwright';
import { readHub } from './hub-env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const verifyRoot = path.join(root, '.hub', 'verify');
const GEO = { latitude: 33.9765, longitude: -118.4176 };
const VIEWPORTS = {
	phone: { width: 390, height: 844 },
	desktop: { width: 1280, height: 800 }
};
const KEYS = [
	'PUBLIC_MAPBOX_ACCESS_TOKEN',
	'MAPBOX_ACCESS_TOKEN',
	'GOOGLE_PLACES_API_KEY',
	'PUBLIC_GOOGLE_MAPS_BROWSER_KEY'
];

function parseArgs(argv) {
	const out = { _: [] };
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (!a.startsWith('--')) {
			out._.push(a);
			continue;
		}
		const key = a.slice(2);
		const next = argv[i + 1];
		if (next === undefined || next.startsWith('--')) out[key] = true;
		else {
			out[key] = next;
			i++;
		}
	}
	return out;
}

function parseEnv(file) {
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

function envFile() {
	return parseEnv(path.join(root, '.env.local'));
}

function hub() {
	const info = readHub(root);
	return {
		env: info.env,
		port: String(info.testPort),
		origin: info.testOrigin,
		testUrl: info.testUrl
	};
}

function fail(message) {
	console.error(message);
	process.exit(1);
}

function runId(flags) {
	if (!flags.run || flags.run === true) fail('pass --run <id>');
	if (!/^[a-zA-Z0-9._-]+$/.test(flags.run)) fail('--run must be a simple name');
	return flags.run;
}

function sessionDir(run) {
	return path.join(verifyRoot, 'sessions', run);
}

function evidenceDir(flags, run) {
	if (flags.evidence && flags.evidence !== true) return path.resolve(flags.evidence);
	return path.join(verifyRoot, 'evidence', run);
}

function readState(run) {
	const file = path.join(sessionDir(run), 'state.json');
	if (!fs.existsSync(file)) return { viewport: 'phone', geo: GEO };
	return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeState(run, state) {
	const dir = sessionDir(run);
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(state, null, 2) + '\n');
}

function pidAlive(pid) {
	try {
		process.kill(pid, 0);
		return true;
	} catch {
		return false;
	}
}

function pidCwd(pid) {
	try {
		return fs.readlinkSync(`/proc/${pid}/cwd`);
	} catch {
		return null;
	}
}

function readPidFile(name) {
	const file = path.join(root, '.hub', name);
	if (!fs.existsSync(file)) return null;
	const pid = Number(fs.readFileSync(file, 'utf8').trim());
	return Number.isInteger(pid) ? pid : null;
}

function vitePid() {
	return readPidFile('vite-test.pid');
}

function browsingPid() {
	return readPidFile('vite.pid');
}

async function status(url, redirect) {
	const res = await fetch(url, { redirect });
	return res.status;
}

function locator(page, flags) {
	let loc;
	if (flags.testid) loc = page.getByTestId(flags.testid);
	else if (flags.role) {
		const roleOpts = {};
		if (flags.name) roleOpts.name = flags.name;
		if (flags.exact === true) roleOpts.exact = true;
		loc = page.getByRole(flags.role, Object.keys(roleOpts).length ? roleOpts : undefined);
	} else if (flags.label) loc = page.getByLabel(flags.label);
	else if (flags.selector) loc = page.locator(flags.selector);
	else fail('pass --testid, --role, --label, or --selector');
	if (flags.testid && flags.name) loc = loc.filter({ hasText: flags.name });
	return loc.filter({ visible: true }).first();
}

async function withPage(flags, fn, opts = {}) {
	const run = runId(flags);
	const state = readState(run);
	const viewportName = flags.viewport || state.viewport || 'phone';
	const viewport = VIEWPORTS[viewportName];
	if (!viewport) fail('--viewport must be phone or desktop');
	const geo = flags.geo && flags.geo !== true ? parseGeo(flags.geo) : state.geo || GEO;
	const profile = path.join(sessionDir(run), 'profile');
	fs.mkdirSync(profile, { recursive: true });
	const { origin } = hub();
	const context = await chromium.launchPersistentContext(profile, {
		headless: true,
		viewport,
		geolocation: geo,
		permissions: ['geolocation'],
		baseURL: origin,
		locale: 'en-US'
	});
	const page = context.pages()[0] || (await context.newPage());
	try {
		if (opts.restore !== false) {
			if (!state.url) fail('no page open for this --run; sign-in or goto first');
			await page.goto(state.url, { waitUntil: 'domcontentloaded' });
			await settle(page);
		}
		await fn(page, { run, state, origin, geo, viewport: viewportName });
		writeState(run, {
			viewport: viewportName,
			geo,
			url: page.url(),
			id: flags.id || state.id,
			name: flags.name || state.name
		});
	} finally {
		await context.close();
	}
}

async function settle(page) {
	await page
		.waitForFunction(() => (document.body?.innerText || '').trim().length > 20, null, { timeout: 15000 })
		.catch(() => {});
}

function parseGeo(value) {
	const [lat, lng] = String(value).split(',').map(Number);
	if (!Number.isFinite(lat) || !Number.isFinite(lng)) fail('--geo must be lat,lng');
	return { latitude: lat, longitude: lng };
}

async function doctor() {
	const { env, port, origin, testUrl } = hub();
	const problems = [];
	let sessionCode = 0;
	try {
		sessionCode = await status(`${origin}/api/session`, 'follow');
	} catch {
		sessionCode = 0;
	}
	if (sessionCode !== 200) {
		if (!sessionCode) problems.push(`nothing is answering ${origin}`);
		else problems.push(`/api/session returned ${sessionCode}`);
	} else {
		const pid = vitePid();
		const cwd = pid ? pidCwd(pid) : null;
		if (pid && pidAlive(pid) && cwd === root) console.log(`port ${port} pid ${pid} cwd matches`);
		else console.log(`port ${port} answering`);
	}

	let head = 'unknown';
	try {
		head = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
		console.log(`head ${head}`);
	} catch {
		problems.push('git rev-parse failed');
	}

	const dbUrl = testUrl;
	if (!dbUrl) problems.push('test database URL is missing');
	else if (/neon\.tech|neon\.build/i.test(dbUrl)) problems.push('test database URL points at Neon; refusing');
	else {
		const sql = postgres(dbUrl, { max: 1, connect_timeout: 5 });
		try {
			await sql`select 1 as ok`;
			const rows = await sql`
				select id, status, activity, location
				from post
				where session_id = 'seed-fake-live'
				limit 1`;
			if (!rows.length) problems.push('seed post seed-fake-live is missing');
			else if (rows[0].status !== 'live') problems.push(`seed post ${rows[0].id} status is ${rows[0].status}`);
			else console.log(`db up; seed live id=${rows[0].id} activity=${rows[0].activity} location=${rows[0].location}`);
		} catch (err) {
			problems.push(`db check failed: ${err.message}`);
		} finally {
			await sql.end({ timeout: 2 });
		}
	}

	for (const key of KEYS) console.log(`${key} ${env[key] ? 'present' : 'missing'}`);
	for (const key of KEYS) if (!env[key]) problems.push(`${key} missing`);

	let mockCode = 0;
	try {
		mockCode = await status(`${origin}/auth/mock?id=verify-doctor&name=Doctor`, 'manual');
	} catch {
		problems.push('mock sign-in request failed');
	}
	if (mockCode === 302) console.log('mock sign-in on');
	else problems.push(`mock sign-in returned ${mockCode || 'no response'}; the test hub must be started with OAUTH_MOCK=1`);

	if (problems.length) {
		for (const p of problems) console.error(`doctor: ${p}`);
		process.exit(1);
	}
	console.log('doctor ok');
}

async function launch() {
	const { port, origin } = hub();
	const ownerPath = path.join(verifyRoot, 'owner.json');
	fs.mkdirSync(verifyRoot, { recursive: true });
	let up = false;
	try {
		up = (await status(`${origin}/api/session`, 'follow')) === 200;
	} catch {
		up = false;
	}
	const before = vitePid();
	if (up) {
		const owner = { startedVite: false, pid: before, port, origin, role: 'test' };
		fs.writeFileSync(ownerPath, JSON.stringify(owner, null, 2) + '\n');
		console.log(`launch: already up ${origin}${before ? ` pid ${before}` : ''}`);
		return;
	}
	if (before && pidAlive(before)) fail(`launch: test pid ${before} is alive but ${origin} is not ready; see .hub/vite-test.log`);
	console.log('launch: starting hub:test');
	const code = await new Promise((resolve) => {
		const child = spawn('bash', ['scripts/hub-test.sh'], {
			cwd: root,
			env: { ...process.env, HOST: '127.0.0.1' },
			stdio: 'inherit'
		});
		child.on('exit', (c) => resolve(c ?? 1));
	});
	if (code !== 0) fail(`launch: hub:test exited ${code}`);
	const after = vitePid();
	const owner = { startedVite: true, pid: after, port, origin, role: 'test' };
	fs.writeFileSync(ownerPath, JSON.stringify(owner, null, 2) + '\n');
	console.log(`launch: started ${origin} pid ${after}`);
}

function restoreSeed() {
	const { testUrl } = hub();
	if (!testUrl || !testUrl.endsWith('/postup_test')) fail('cleanup: refusing to reseed a database other than postup_test');
	if (/neon\.tech|neon\.build/i.test(testUrl)) fail('cleanup: refusing a Neon URL');
	const env = { ...process.env, ...envFile(), DATABASE_URL: testUrl };
	execFileSync(process.execPath, ['scripts/seed-fake.mjs'], { cwd: root, env, stdio: 'inherit' });
}

function cleanup(flags) {
	const ownerPath = path.join(verifyRoot, 'owner.json');
	const browse = browsingPid();
	if (fs.existsSync(ownerPath)) {
		const owner = JSON.parse(fs.readFileSync(ownerPath, 'utf8'));
		const ownTest = owner.startedVite && owner.pid && owner.pid !== browse && pidAlive(owner.pid) && pidCwd(owner.pid) === root;
		if (ownTest) {
			process.kill(owner.pid, 'SIGTERM');
			console.log(`cleanup: stopped test vite pid ${owner.pid}`);
		} else console.log('cleanup: left the existing hub running');
	} else console.log('cleanup: no launch owner file; left the hub running');
	restoreSeed();
	if (flags.run && flags.run !== true) {
		fs.rmSync(sessionDir(flags.run), { recursive: true, force: true });
		const evidence = evidenceDir(flags, flags.run);
		console.log(`cleanup: removed session ${flags.run}; evidence kept at ${evidence}`);
	}
}

async function signIn(flags) {
	const id = flags.id;
	const name = flags.name;
	if (!id || id === true || !name || name === true) fail('sign-in needs --id and --name');
	const viewport = flags.viewport || 'phone';
	if (!VIEWPORTS[viewport]) fail('--viewport must be phone or desktop');
	const geo = flags.geo && flags.geo !== true ? parseGeo(flags.geo) : GEO;
	await withPage(
		{ ...flags, viewport, geo: `${geo.latitude},${geo.longitude}` },
		async (page) => {
			await page.goto(`/auth/mock?id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}&next=/`, {
				waitUntil: 'domcontentloaded'
			});
			await page.waitForURL((url) => !url.pathname.startsWith('/auth/mock'), { timeout: 15000 });
			console.log(`signed in as ${name} (${viewport}) at ${page.url()}`);
		},
		{ restore: false }
	);
}

async function gotoPath(flags) {
	if (!flags.path || flags.path === true) fail('goto needs --path');
	await withPage(
		flags,
		async (page) => {
			await page.goto(flags.path, { waitUntil: 'domcontentloaded' });
			console.log(`opened ${page.url()}`);
		},
		{ restore: false }
	);
}

async function click(flags) {
	await withPage(flags, async (page) => {
		const loc = locator(page, flags);
		await loc.waitFor({ state: 'visible', timeout: Number(flags.timeout || 20000) });
		await loc.click();
		console.log('clicked');
	});
}

async function fill(flags) {
	if (flags.value === undefined || flags.value === true) fail('fill needs --value');
	await withPage(flags, async (page) => {
		const loc = locator(page, flags);
		await loc.waitFor({ state: 'visible', timeout: Number(flags.timeout || 20000) });
		await loc.fill(flags.value);
		console.log('filled');
	});
}

async function waitFor(flags) {
	await withPage(flags, async (page) => {
		const loc = locator(page, flags);
		await loc.waitFor({ state: 'visible', timeout: Number(flags.timeout || 20000) });
		const text = (await loc.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
		console.log(`visible ${text.slice(0, 180)}`);
	});
}

async function snapshot(flags) {
	const run = runId(flags);
	const name = flags.name && flags.name !== true ? flags.name : 'page.aria.txt';
	const dir = evidenceDir(flags, run);
	fs.mkdirSync(dir, { recursive: true });
	const file = path.join(dir, name);
	await withPage(flags, async (page) => {
		await settle(page);
		const body = await page.locator('body').ariaSnapshot();
		if (!body || !body.trim()) fail(`snapshot was empty at ${page.url()}`);
		fs.writeFileSync(file, body);
		console.log(`snapshot ${file} (${body.length} chars)`);
	});
}

async function shot(flags) {
	const run = runId(flags);
	const name = flags.name && flags.name !== true ? flags.name : 'page.png';
	const dir = evidenceDir(flags, run);
	fs.mkdirSync(dir, { recursive: true });
	const file = path.join(dir, name);
	await withPage(flags, async (page) => {
		await settle(page);
		await page.screenshot({ path: file, fullPage: true });
		const size = fs.statSync(file).size;
		if (size < 8000) fail(`screenshot is ${size} bytes at ${page.url()}; the page was not painted`);
		console.log(`screenshot ${file} (${size} bytes)`);
	});
}

async function api(flags) {
	if (!flags.path || flags.path === true) fail('api needs --path');
	const run = runId(flags);
	const name = flags.name && flags.name !== true ? flags.name : 'response.json';
	const dir = evidenceDir(flags, run);
	fs.mkdirSync(dir, { recursive: true });
	const file = path.join(dir, name);
	const method = String(flags.method || 'GET').toUpperCase();
	await withPage(flags, async (page) => {
		const res = await page.request.fetch(flags.path, { method });
		const text = await res.text();
		fs.writeFileSync(file, text);
		fs.writeFileSync(`${file}.status`, `${res.status()}\n`);
		console.log(`api ${method} ${flags.path} ${res.status()} ${file}`);
		if (!res.ok()) process.exitCode = 1;
	});
}

function usage() {
	console.log(`node scripts/verify/drive.mjs <doctor|launch|cleanup|sign-in|goto|click|fill|wait|snapshot|screenshot|api>`);
}

const flags = parseArgs(process.argv.slice(2));
const cmd = flags._[0];
const commands = {
	doctor,
	launch,
	cleanup: () => cleanup(flags),
	'sign-in': () => signIn(flags),
	goto: () => gotoPath(flags),
	click: () => click(flags),
	fill: () => fill(flags),
	wait: () => waitFor(flags),
	snapshot: () => snapshot(flags),
	screenshot: () => shot(flags),
	api: () => api(flags)
};
if (!cmd || !commands[cmd]) {
	usage();
	process.exit(cmd ? 2 : 0);
}
await commands[cmd]();
