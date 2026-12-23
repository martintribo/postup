#!/usr/bin/env node
/**
 * Cluster stored function descriptions by semantic similarity and classify
 * each group from the actual source. No API key and no paid LLM call.
 *
 *   node scripts/duplicates/cluster.mjs
 *   node scripts/duplicates/cluster.mjs --snapshot before
 *   node scripts/duplicates/cluster.mjs --snapshot after
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractFunctions } from './extract.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DOCS = path.join(ROOT, 'docs/duplicates');

const STOP = new Set(
	`a an the and or of to for from in on at by with as is are was were be been being
	 this that these those it its into over after before when then than so if not no
	 yes do does did done can could should would will may might must return returns
	 returned returning using use used via per each every any all one two three
	 also only just still already more most other another same such`.split(/\s+/)
);

function arg(name, fallback = null) {
	const i = process.argv.indexOf(name);
	if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
	return fallback;
}

function tokenize(text) {
	return String(text || '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.split(/\s+/)
		.filter((t) => t.length > 1 && !STOP.has(t));
}

function tfidf(docs) {
	const df = new Map();
	const tfs = docs.map((tokens) => {
		const tf = new Map();
		for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
		for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
		return tf;
	});
	const n = docs.length || 1;
	return tfs.map((tf) => {
		const vec = new Map();
		let norm = 0;
		for (const [t, c] of tf) {
			const w = (1 + Math.log(c)) * Math.log((n + 1) / ((df.get(t) || 0) + 1));
			vec.set(t, w);
			norm += w * w;
		}
		norm = Math.sqrt(norm) || 1;
		for (const [t, w] of vec) vec.set(t, w / norm);
		return vec;
	});
}

function cosine(a, b) {
	let s = 0;
	const [small, large] = a.size < b.size ? [a, b] : [b, a];
	for (const [t, w] of small) s += w * (large.get(t) || 0);
	return s;
}

function normalizeSource(src) {
	return String(src || '')
		.replace(/\/\*[\s\S]*?\*\//g, ' ')
		.replace(/\/\/.*$/gm, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

function codeTokens(src) {
	return normalizeSource(src)
		.replace(/(['"`])(?:\\.|(?!\1).)*\1/g, ' STR ')
		.replace(/\b\d+(?:\.\d+)?\b/g, ' NUM ')
		.split(/[^A-Za-z0-9_]+/)
		.filter(Boolean);
}

function shapeKey(src) {
	const keywords = new Set(
		`async function return if else for while switch case break continue const let var
		 await new typeof instanceof true false null undefined try catch finally throw
		 import export from default class extends of in`.split(/\s+/)
	);
	return codeTokens(src)
		.map((t) => (keywords.has(t) || t === 'STR' || t === 'NUM' ? t : 'ID'))
		.join(' ');
}

function jaccard(aTokens, bTokens) {
	const a = new Set(aTokens);
	const b = new Set(bTokens);
	if (!a.size && !b.size) return 1;
	let inter = 0;
	for (const t of a) if (b.has(t)) inter++;
	return inter / (a.size + b.size - inter);
}

function loadJson(file, fallback = null) {
	if (!fs.existsSync(file)) return fallback;
	return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function packageOf(file) {
	if (file.startsWith('src/lib/server/')) return 'server';
	if (file.startsWith('src/lib/components/')) return 'components';
	if (file.startsWith('src/lib/')) return 'lib';
	if (file.startsWith('src/routes/api/')) return 'routes-api';
	if (file.startsWith('src/routes/')) return 'routes';
	return 'app';
}

function classifyGroup(members) {
	if (members.length < 2)
		return { kind: 'Not a duplicate', whatDiffers: 'Only one function in the group.' };
	const norms = members.map((m) => normalizeSource(m.source));
	const shapes = members.map((m) => shapeKey(m.source));
	const identical = norms.every((n) => n === norms[0]);
	if (identical) {
		return {
			kind: 'Identical',
			whatDiffers: 'The copies match after comments and whitespace are ignored.'
		};
	}
	const sameShape = shapes.every((s) => s === shapes[0]);
	if (sameShape) {
		return {
			kind: 'Same shape',
			whatDiffers:
				'The copies share the same control-flow shape; names, literals, or small expressions differ.'
		};
	}
	let minJ = 1;
	for (let i = 0; i < members.length; i++) {
		for (let j = i + 1; j < members.length; j++) {
			minJ = Math.min(minJ, jaccard(codeTokens(members[i].source), codeTokens(members[j].source)));
		}
	}
	if (minJ >= 0.55) {
		return {
			kind: 'Edited copy',
			whatDiffers: `The copies share most tokens (lowest pairwise overlap ${minJ.toFixed(2)}) but the source was edited.`
		};
	}
	return {
		kind: 'Same job',
		whatDiffers:
			'The descriptions cluster together, but the implementations are not copies of one source.'
	};
}

function suggestedHome(members) {
	const files = [...new Set(members.map((m) => m.file))];
	const pkgs = [...new Set(members.map((m) => packageOf(m.file)))];
	if (pkgs.length === 1 && pkgs[0] === 'server') return 'src/lib/server';
	if (pkgs.every((p) => p === 'components' || p === 'routes' || p === 'lib')) return 'src/lib';
	if (pkgs.includes('server') && pkgs.some((p) => p !== 'server'))
		return 'src/lib (shared; do not import server from the client)';
	return files[0];
}

function keepIndex(members) {
	let best = 0;
	for (let i = 1; i < members.length; i++) {
		const a = members[best];
		const b = members[i];
		const aShared = a.file.startsWith('src/lib/') ? 1 : 0;
		const bShared = b.file.startsWith('src/lib/') ? 1 : 0;
		if (bShared > aShared) best = i;
		else if (bShared === aShared && b.lines > a.lines) best = i;
	}
	return best;
}

function cluster({ functions, descriptions, inspections, threshold }) {
	const descById = new Map(descriptions.map((d) => [d.id, d.description]));
	const items = functions.map((fn) => ({
		...fn,
		description: descById.get(fn.id) || ''
	}));
	const missing = items.filter((f) => !f.description);
	const vectors = tfidf(items.map((f) => tokenize(f.description)));
	// Average-link agglomerative clustering. Single-link union-find chained
	// unrelated API wrappers through weak shared words such as "fetch".
	const clusters = items.map((_, i) => [i]);
	const pairs = [];
	const simCache = new Map();
	const simOf = (i, j) => {
		const key = i < j ? `${i}:${j}` : `${j}:${i}`;
		if (!simCache.has(key)) simCache.set(key, cosine(vectors[i], vectors[j]));
		return simCache.get(key);
	};
	for (let i = 0; i < items.length; i++) {
		for (let j = i + 1; j < items.length; j++) {
			const sim = simOf(i, j);
			if (sim >= threshold)
				pairs.push({ a: items[i].id, b: items[j].id, similarity: Number(sim.toFixed(3)) });
		}
	}
	const avgLink = (a, b) => {
		let s = 0;
		for (const i of a) for (const j of b) s += simOf(i, j);
		return s / (a.length * b.length);
	};
	while (clusters.length > 1) {
		let best = -1;
		let bi = -1;
		let bj = -1;
		for (let i = 0; i < clusters.length; i++) {
			for (let j = i + 1; j < clusters.length; j++) {
				const s = avgLink(clusters[i], clusters[j]);
				if (s > best) {
					best = s;
					bi = i;
					bj = j;
				}
			}
		}
		if (best < threshold) break;
		clusters[bi] = clusters[bi].concat(clusters[bj]);
		clusters.splice(bj, 1);
	}
	// Identical source still joins a cluster even if descriptions drifted.
	const byNorm = new Map();
	items.forEach((item, i) => {
		const n = normalizeSource(item.source);
		if (!n) return;
		if (!byNorm.has(n)) byNorm.set(n, []);
		byNorm.get(n).push(i);
	});
	const indexCluster = new Map();
	clusters.forEach((c, ci) => c.forEach((i) => indexCluster.set(i, ci)));
	for (const idxs of byNorm.values()) {
		if (idxs.length < 2) continue;
		const target = indexCluster.get(idxs[0]);
		for (const i of idxs.slice(1)) {
			const other = indexCluster.get(i);
			if (other === target) continue;
			clusters[target] = clusters[target].concat(clusters[other]);
			for (const k of clusters[other]) indexCluster.set(k, target);
			clusters[other] = [];
		}
	}
	const buckets = new Map();
	clusters.forEach((c, ci) => {
		if (c.length)
			buckets.set(
				ci,
				c.map((i) => items[i])
			);
	});
	const inspectByKey = new Map((inspections?.groups || []).map((g) => [g.key, g]));
	const groups = [];
	for (const members of buckets.values()) {
		if (members.length < 2) continue;
		members.sort((a, b) => a.file.localeCompare(b.file) || a.startLine - b.startLine);
		const auto = classifyGroup(members);
		const key = members
			.map((m) => m.id)
			.sort()
			.join('|');
		const inspected = inspectByKey.get(key) || inspections?.byMembers?.(members);
		const kind = inspected?.kind || auto.kind;
		if (kind === 'Not a duplicate' && !inspected?.keep) continue;
		const keep = inspected?.keepId
			? Math.max(
					0,
					members.findIndex((m) => m.id === inspected.keepId)
				)
			: keepIndex(members);
		const removable = members.reduce((n, m, i) => n + (i === keep ? 0 : m.lines), 0);
		groups.push({
			id: `g${groups.length + 1}`,
			key,
			title: inspected?.title || members[0].description.slice(0, 72),
			kind,
			copies: members.length,
			packages: [...new Set(members.map((m) => packageOf(m.file)))],
			removableLines: removable,
			suggestedHome: inspected?.suggestedHome || suggestedHome(members),
			keepId: members[keep].id,
			whatDiffers: inspected?.whatDiffers || auto.whatDiffers,
			recommendation: inspected?.recommendation || null,
			action: inspected?.action || 'review',
			bug: inspected?.bug || null,
			members: members.map((m, i) => ({
				id: m.id,
				name: m.name,
				file: m.file,
				startLine: m.startLine,
				endLine: m.endLine,
				lines: m.lines,
				role: i === keep ? 'Keep this one' : 'Copy',
				description: m.description,
				source: m.source
			}))
		});
	}
	groups.sort((a, b) => b.removableLines - a.removableLines || b.copies - a.copies);
	groups.forEach((g, i) => {
		g.id = `g${i + 1}`;
	});
	const counts = {
		Identical: 0,
		'Same shape': 0,
		'Edited copy': 0,
		'Same job': 0,
		'Not a duplicate': 0
	};
	for (const g of groups) counts[g.kind] = (counts[g.kind] || 0) + 1;
	return {
		functionCount: items.length,
		describedCount: items.length - missing.length,
		missingDescriptions: missing.map((m) => m.id),
		threshold,
		pairCount: pairs.length,
		groupCount: groups.length,
		counts,
		groups
	};
}

function matchInspection(inspections, members) {
	if (!inspections?.groups) return null;
	const ids = new Set(members.map((m) => m.id));
	const names = members
		.map((m) => `${m.file}:${m.name}`)
		.sort()
		.join('|');
	for (const g of inspections.groups) {
		if (g.ids && g.ids.length === members.length && g.ids.every((id) => ids.has(id))) return g;
		if (g.members && g.members.slice().sort().join('|') === names) return g;
	}
	return null;
}

function renderReport(result, snapshot) {
	const lines = [];
	lines.push(`# Duplicate functions (${snapshot})`);
	lines.push('');
	lines.push(`Functions described: ${result.describedCount} of ${result.functionCount}.`);
	lines.push(
		`Clustering: TF-IDF cosine similarity on the stored descriptions, threshold ${result.threshold}.`
	);
	lines.push(`Groups with two or more copies: ${result.groupCount}.`);
	lines.push('');
	lines.push('| Kind | Groups |');
	lines.push('| --- | --- |');
	for (const [k, n] of Object.entries(result.counts)) lines.push(`| ${k} | ${n} |`);
	lines.push('');
	for (const g of result.groups) {
		lines.push(`## ${g.title}`);
		lines.push('');
		lines.push(`- Kind: ${g.kind}`);
		lines.push(`- Copies: ${g.copies}`);
		lines.push(`- Removable lines: ${g.removableLines}`);
		lines.push(`- Suggested home: ${g.suggestedHome}`);
		lines.push(`- Keep: ${g.keepId}`);
		lines.push(`- Action: ${g.action}`);
		if (g.bug) lines.push(`- Bug: ${g.bug}`);
		lines.push(`- What differs: ${g.whatDiffers}`);
		if (g.recommendation) lines.push(`- Recommendation: ${g.recommendation}`);
		lines.push('');
		for (const m of g.members) {
			lines.push(`- ${m.role}: \`${m.name}\` at \`${m.file}:${m.startLine}\` (${m.lines} lines)`);
		}
		lines.push('');
	}
	return lines.join('\n');
}

function renderViewer(result, snapshot) {
	const data = JSON.stringify(result).replace(/</g, '\\u003c');
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Duplicate functions · ${snapshot}</title>
<style>
:root { --bg:#f6f4ef; --card:#fff; --ink:#1c1917; --muted:#78716c; --line:#e7e5e4; --accent:#1d4ed8; }
* { box-sizing:border-box; }
body { margin:0; font:14px/1.45 ui-sans-serif, system-ui, sans-serif; background:var(--bg); color:var(--ink); }
header { display:flex; justify-content:space-between; gap:16px; padding:16px 20px; border-bottom:1px solid var(--line); background:#fff; }
h1 { margin:0; font-size:18px; }
.sub { color:var(--muted); font-size:12px; }
.layout { display:grid; grid-template-columns: 320px 1fr; min-height: calc(100vh - 64px); }
aside { border-right:1px solid var(--line); background:#fff; overflow:auto; }
.filters { padding:12px; display:flex; flex-wrap:wrap; gap:6px; }
.filters button, .search { border:1px solid var(--line); background:#fff; border-radius:999px; padding:4px 10px; }
.search { width:calc(100% - 24px); margin:0 12px 8px; border-radius:8px; padding:8px; }
.group { display:block; width:100%; text-align:left; border:0; border-bottom:1px solid var(--line); background:#fff; padding:10px 12px; cursor:pointer; }
.group.on { background:#eff6ff; }
.kind { font-size:11px; font-weight:700; letter-spacing:.02em; }
.Identical { color:#166534; } .Same\\ shape, .shape { color:#1d4ed8; } .Edited\\ copy, .edited { color:#b45309; } .Same\\ job, .job { color:#7c3aed; }
main { padding:20px; overflow:auto; }
.meta { display:flex; gap:18px; flex-wrap:wrap; margin:8px 0 16px; }
.meta b { display:block; font-size:11px; color:var(--muted); font-weight:600; }
table { width:100%; border-collapse:collapse; background:#fff; }
th, td { text-align:left; padding:8px; border-bottom:1px solid var(--line); vertical-align:top; }
pre { background:#1c1917; color:#fafaf9; padding:12px; overflow:auto; border-radius:8px; font:12px/1.4 ui-monospace, monospace; }
.split { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.note { background:#fff; border:1px solid var(--line); border-radius:8px; padding:12px; margin:12px 0; }
@media (max-width: 900px) { .layout, .split { grid-template-columns:1fr; } }
</style>
</head>
<body>
<header>
  <div>
    <h1>Duplicate functions</h1>
    <div class="sub">${snapshot} snapshot · ${result.groupCount} groups among ${result.functionCount} functions</div>
  </div>
  <div class="sub">Open this file in a browser. Clustering uses stored descriptions only.</div>
</header>
<div class="layout">
  <aside>
    <input class="search" id="q" placeholder="Search groups"/>
    <div class="filters" id="filters"></div>
    <div id="list"></div>
  </aside>
  <main id="detail"></main>
</div>
<script>
const DATA = ${data};
const kinds = ['Identical','Same shape','Edited copy','Same job','Not a duplicate'];
let kind = 'all';
let selected = DATA.groups[0]?.id || null;
const counts = DATA.counts;
document.getElementById('filters').innerHTML = ['all', ...kinds].map(k => {
  const n = k==='all' ? DATA.groupCount : (counts[k]||0);
  return '<button data-k="'+k+'">'+k+' '+n+'</button>';
}).join('');
function visible() {
  const q = document.getElementById('q').value.toLowerCase();
  return DATA.groups.filter(g => (kind==='all' || g.kind===kind) && (!q || (g.title+' '+g.members.map(m=>m.name+' '+m.file).join(' ')).toLowerCase().includes(q)));
}
function renderList() {
  const rows = visible();
  document.getElementById('list').innerHTML = rows.map(g =>
    '<button class="group'+(g.id===selected?' on':'')+'" data-id="'+g.id+'"><div class="kind">'+g.kind+'</div><b>'+escapeHtml(g.title)+'</b><div class="sub">'+g.copies+' copies · '+g.removableLines+' removable lines</div></button>'
  ).join('') || '<p class="sub" style="padding:12px">No groups.</p>';
}
function escapeHtml(s){return String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}
function renderDetail() {
  const g = DATA.groups.find(x => x.id===selected) || visible()[0];
  if (!g) { document.getElementById('detail').innerHTML = '<p>Select a group.</p>'; return; }
  selected = g.id;
  const left = g.members[0];
  const right = g.members[1] || g.members[0];
  document.getElementById('detail').innerHTML =
    '<div class="kind">'+g.kind+'</div><h2>'+escapeHtml(g.title)+'</h2>'+
    '<div class="meta"><div><b>Copies</b>'+g.copies+'</div><div><b>Removable lines</b>'+g.removableLines+'</div><div><b>Suggested home</b>'+escapeHtml(g.suggestedHome)+'</div><div><b>Action</b>'+escapeHtml(g.action)+'</div></div>'+
    '<table><thead><tr><th>Show</th><th>Function</th><th>Location</th><th>Lines</th><th>Role</th></tr></thead><tbody>'+
    g.members.map(m=>'<tr><td>'+(m.id===g.keepId?'Keep':'')+'</td><td><code>'+escapeHtml(m.name)+'</code><div class="sub">'+escapeHtml(m.description)+'</div></td><td>'+escapeHtml(m.file)+':'+m.startLine+'</td><td>'+m.lines+'</td><td>'+escapeHtml(m.role)+'</td></tr>').join('')+
    '</tbody></table>'+
    '<div class="note"><b>What differs:</b> '+escapeHtml(g.whatDiffers)+(g.bug?'<br><b>Bug:</b> '+escapeHtml(g.bug):'')+(g.recommendation?'<br><b>Recommendation:</b> '+escapeHtml(g.recommendation):'')+'</div>'+
    '<div class="split"><div><div class="sub">'+escapeHtml(left.file)+':'+left.startLine+'</div><pre>'+escapeHtml(left.source)+'</pre></div><div><div class="sub">'+escapeHtml(right.file)+':'+right.startLine+'</div><pre>'+escapeHtml(right.source)+'</pre></div></div>';
}
document.getElementById('filters').onclick = (e) => { const b=e.target.closest('button'); if(!b) return; kind=b.dataset.k; renderList(); };
document.getElementById('list').onclick = (e) => { const b=e.target.closest('button'); if(!b) return; selected=b.dataset.id; renderList(); renderDetail(); };
document.getElementById('q').oninput = () => { renderList(); };
renderList(); renderDetail();
</script>
</body>
</html>`;
}

function main() {
	const snapshot = arg('--snapshot', 'current');
	const threshold = Number(arg('--threshold', '0.52'));
	const descPath = arg('--descriptions', path.join(DOCS, 'descriptions.json'));
	const inspectPath = arg('--inspections', path.join(DOCS, 'inspections.json'));
	const functionsPath = arg('--functions', null);
	const descriptions = loadJson(descPath);
	if (!descriptions) {
		console.error('missing descriptions at', descPath);
		process.exit(1);
	}
	const extracted = functionsPath ? loadJson(functionsPath) : extractFunctions();
	const functions = extracted.functions || extracted;
	const inspections = loadJson(inspectPath, { groups: [] });
	inspections.byMembers = (members) => matchInspection(inspections, members);
	const result = cluster({
		functions,
		descriptions: descriptions.descriptions || descriptions,
		inspections,
		threshold
	});
	result.snapshot = snapshot;
	result.generatedAt = new Date().toISOString();
	fs.mkdirSync(DOCS, { recursive: true });
	const prefix = snapshot === 'current' ? '' : `${snapshot}-`;
	fs.writeFileSync(
		path.join(DOCS, `${prefix}clusters.json`),
		JSON.stringify(result, null, 2) + '\n'
	);
	fs.writeFileSync(path.join(DOCS, `${prefix}report.md`), renderReport(result, snapshot));
	fs.writeFileSync(path.join(DOCS, `${prefix}viewer.html`), renderViewer(result, snapshot));
	if (snapshot === 'current') {
		fs.writeFileSync(path.join(DOCS, 'clusters.json'), JSON.stringify(result, null, 2) + '\n');
		fs.writeFileSync(path.join(DOCS, 'report.md'), renderReport(result, snapshot));
		fs.writeFileSync(path.join(DOCS, 'viewer.html'), renderViewer(result, snapshot));
	}
	console.log(
		`${snapshot}: ${result.functionCount} functions, ${result.groupCount} groups`,
		result.counts
	);
	if (result.missingDescriptions.length) {
		console.warn('missing descriptions:', result.missingDescriptions.length);
	}
}

const isDirect =
	process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) main();

export { cluster, tokenize, classifyGroup };
