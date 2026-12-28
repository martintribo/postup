#!/usr/bin/env node
/**
 * Post a live PostUp project update.
 * Token and origin come from the environment or a mode-600 file. Never printed.
 */
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const VAGUE = new Set(['update', 'updates', 'progress', 'wip', 'misc', 'fixes', 'fix', 'stuff', 'todo', 'tbd']);
const MIME = {
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.webp': 'image/webp',
	'.gif': 'image/gif',
	'.avif': 'image/avif'
};

function arg(name) {
	const i = process.argv.indexOf(name);
	if (i === -1) return '';
	return process.argv[i + 1] ?? '';
}

function die(message) {
	console.error(message);
	process.exit(1);
}

async function readSecretFile(path) {
	const text = (await readFile(path, 'utf8')).trim();
	if (!text) die(`Empty file: ${path}`);
	return text;
}

async function origin() {
	if (process.env.POSTUP_URL) return process.env.POSTUP_URL.replace(/\/$/, '');
	const file = process.env.POSTUP_URL_FILE || resolve(ROOT, '.hub/instance-url');
	try {
		return (await readSecretFile(file)).replace(/\/$/, '');
	} catch {
		die('Set POSTUP_URL or write the origin to .hub/instance-url');
	}
}

async function token() {
	if (process.env.POSTUP_AGENT_TOKEN) return process.env.POSTUP_AGENT_TOKEN.trim();
	const file = process.env.POSTUP_AGENT_TOKEN_FILE || resolve(ROOT, '.hub/agent-token');
	try {
		return await readSecretFile(file);
	} catch {
		die('Set POSTUP_AGENT_TOKEN or write the token to .hub/agent-token');
	}
}

function pitchOrDie(raw) {
	const pitch = raw.trim();
	if (!pitch) die('pitch is required');
	if ([...pitch].length > 60) die(`pitch is ${[...pitch].length} characters; the maximum is 60`);
	if (VAGUE.has(pitch.toLowerCase())) die(`pitch is too vague: ${pitch}`);
	return pitch;
}

function mimeFor(path) {
	const dot = path.slice(path.lastIndexOf('.')).toLowerCase();
	const type = MIME[dot];
	if (!type) die(`Unsupported image ${path}. Use PNG, JPEG, WebP, GIF, or AVIF.`);
	return type;
}

async function fileBlob(path) {
	const buf = await readFile(path);
	if (buf.length === 0) die(`Empty image: ${path}`);
	if (buf.length > 8 * 1024 * 1024) die('Image is over 8 MB');
	return new Blob([buf], { type: mimeFor(path) });
}

function cookiesFrom(res, jar) {
	const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
	for (const line of list) {
		const [pair] = line.split(';');
		const eq = pair.indexOf('=');
		if (eq > 0) jar.set(pair.slice(0, eq), pair.slice(eq + 1));
	}
}

function cookieHeader(jar) {
	return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function martinSession() {
	const base = await origin();
	const jar = new Map();
	let url = `${base}/auth/mock?id=martin&name=Martin&next=/`;
	for (let i = 0; i < 6; i++) {
		const res = await fetch(url, { redirect: 'manual', headers: { cookie: cookieHeader(jar) } });
		cookiesFrom(res, jar);
		if (res.status >= 300 && res.status < 400) {
			const loc = res.headers.get('location');
			if (!loc) die('Mock sign-in returned a redirect with no location');
			url = new URL(loc, url).toString();
			continue;
		}
		if (!res.ok && res.status !== 200) die(`Mock sign-in failed: ${res.status}`);
		break;
	}
	if (!jar.has('auth-session')) die('Mock sign-in did not set a session. Is OAUTH_MOCK=1 on this instance?');
	return { base, cookie: cookieHeader(jar) };
}

function daysArg() {
	const raw = arg('--days');
	if (!raw) return undefined;
	const days = Number(raw);
	if (!Number.isInteger(days) || days < 1) die('--days must be a whole number of at least 1');
	return days;
}

async function sessionJson(path, options = {}) {
	const { base, cookie } = await martinSession();
	const headers = new Headers(options.headers || {});
	headers.set('cookie', cookie);
	const res = await fetch(`${base}${path}`, { ...options, headers });
	const body = await res.json().catch(() => ({}));
	if (!res.ok) die(`${options.method || 'GET'} ${path} → ${res.status} ${body.error || ''}`.trim());
	return body;
}

async function mint() {
	const days = daysArg();
	const payload = { scope: 'projects' };
	if (days != null) payload.days = days;
	const body = await sessionJson('/api/agent/tokens', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(payload)
	});
	if (!body.token) die('Mint returned no token');
	const base = await origin();
	const dir = resolve(ROOT, '.hub');
	await mkdir(dir, { recursive: true });
	const tokenPath = resolve(dir, 'agent-token');
	const urlPath = resolve(dir, 'instance-url');
	await writeFile(tokenPath, `${body.token}\n`, { mode: 0o600 });
	await chmod(tokenPath, 0o600);
	await writeFile(urlPath, `${base}\n`, { mode: 0o600 });
	console.log(`Wrote ${tokenPath} (scope ${body.scope}, expires ${body.expiresAt})`);
	console.log(`Wrote ${urlPath}`);
}

async function tokens() {
	const body = await sessionJson('/api/agent/tokens');
	const rows = body.tokens || [];
	if (!rows.length) {
		console.log('No tokens');
		return;
	}
	for (const row of rows) {
		console.log(
			`${row.id} scope=${row.scope} expires=${row.expiresAt} revoked=${row.revokedAt || 'no'}`
		);
	}
}

async function revoke() {
	const id = arg('--id');
	const all = process.argv.includes('--all');
	if (Boolean(id) === all) die('revoke needs --id <id> or --all');
	const body = await sessionJson('/api/agent/tokens', {
		method: 'DELETE',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(id ? { id } : {})
	});
	console.log(id ? `Revoked ${body.revoked} token ${body.id}` : `Revoked ${body.revoked} token(s)`);
}

async function api(path, options = {}) {
	const base = await origin();
	const headers = new Headers(options.headers || {});
	headers.set('authorization', `Bearer ${await token()}`);
	const res = await fetch(`${base}${path}`, { ...options, headers });
	const text = await res.text();
	let body = null;
	try {
		body = text ? JSON.parse(text) : null;
	} catch {
		body = { error: text.slice(0, 200) };
	}
	if (!res.ok) die(`${options.method || 'GET'} ${path} → ${res.status} ${body?.error || text.slice(0, 160)}`);
	return body;
}

async function listProjects() {
	const body = await api('/api/agent/projects');
	return body.projects || [];
}

async function resolveProject(ref) {
	if (/^\d+$/.test(ref)) return Number(ref);
	const projects = await listProjects();
	const hit = projects.find((p) => p.name === ref);
	if (!hit) die(`No project named ${JSON.stringify(ref)}. Live projects: ${projects.map((p) => p.name).join(', ') || '(none)'}`);
	return hit.id;
}

async function create() {
	const name = arg('--name');
	const short = arg('--short') || name;
	const description = arg('--description') || short;
	const type = arg('--type') || 'software';
	const cover = arg('--cover');
	if (!name) die('create needs --name');
	let res;
	if (cover) {
		const fd = new FormData();
		fd.set('name', name);
		fd.set('type', type);
		fd.set('shortDescription', short);
		fd.set('description', description);
		fd.set('live', '1');
		fd.set('cover', await fileBlob(cover), basename(cover));
		res = await api('/api/agent/projects?live=1', { method: 'POST', body: fd });
	} else {
		res = await api('/api/agent/projects?live=1', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ name, type, shortDescription: short, description, live: true })
		});
	}
	// Projects are always drafts now: the owner approves them on /drafts.
	if (res.draft) console.log(`Draft ${res.draft.id} (new project ${name}) is waiting for review on /drafts.${res.note ? ' ' + res.note : ''}`);
	else console.log(`Created project ${res.project.id} ${res.project.name} cover=${res.cover || 'none'}`);
}

async function cover() {
	const id = await resolveProject(arg('--project'));
	const image = arg('--image') || arg('--cover');
	if (!image) die('cover needs --image');
	const fd = new FormData();
	fd.set('cover', await fileBlob(image), basename(image));
	const res = await api(`/api/agent/projects/${id}/cover`, { method: 'POST', body: fd });
	console.log(`Cover on project ${id}: ${res.cover}`);
}

async function update() {
	const id = await resolveProject(arg('--project'));
	const pitch = pitchOrDie(arg('--pitch'));
	const notes = arg('--notes');
	const image = arg('--image');
	let res;
	if (image) {
		const fd = new FormData();
		fd.set('pitch', pitch);
		if (notes) fd.set('notes', notes);
		fd.set('image', await fileBlob(image), basename(image));
		res = await api(`/api/agent/projects/${id}/updates`, { method: 'POST', body: fd });
	} else {
		res = await api(`/api/agent/projects/${id}/updates`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ pitch, notes })
		});
	}
	// A draft (202) unless the owner turned on "publish without review" for this token (201).
	if (res.status === 'published') console.log(`Update on project ${id} published (no review): ${pitch}${res.note ? ' ' + res.note : ''}`);
	else if (res.draft) console.log(`Draft ${res.draft.id} (update on project ${id}) is waiting for review on /drafts.${res.note ? ' ' + res.note : ''}`);
	else console.log(`Update ${res.update.id} on project ${id}: ${res.update.pitch} image=${res.update.image || 'none'}`);
}

async function check() {
	const id = await resolveProject(arg('--project'));
	const base = await origin();
	const page = await fetch(`${base}/api/projects/${id}`).then(async (res) => {
		const body = await res.json().catch(() => ({}));
		if (!res.ok) die(`GET /api/projects/${id} → ${res.status} ${body.error || ''}`);
		return body;
	});
	const updates = page.updates || [];
	if (!updates.length) die(`Project ${id} has no updates`);
	console.log(`Project ${id} ${page.project?.name || ''} cover=${page.project?.cover || 'none'}`);
	for (const u of updates) {
		console.log(`- ${u.id} ${u.pitch || '(no pitch)'} image=${u.image || 'none'}`);
		if (u.image) {
			const img = await fetch(new URL(u.image, base));
			if (!img.ok) die(`Image ${u.image} returned ${img.status}`);
		}
	}
}

const cmd = process.argv[2];
const commands = { mint, tokens, revoke, create, cover, update, check };
if (!commands[cmd]) {
	die('Usage: post-update.mjs mint [--days N] | tokens | revoke --id <id>|--all | create | cover | update | check');
}
await commands[cmd]();
