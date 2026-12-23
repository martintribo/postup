#!/usr/bin/env node
/**
 * Build PostUp's package graph from real source imports and enforce the layer model.
 *
 *   node scripts/layers/check.mjs           # write reports and fail on violations
 *   node scripts/layers/check.mjs --stdout  # print the text report only
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LAYERS, PACKAGES, assignPackage, isIgnored, sideAllowed } from './model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'src');
const OUT_DIR = path.join(ROOT, 'docs/layers');
const WRITE = !process.argv.includes('--stdout');

function walk(dir, out = []) {
	for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, ent.name);
		if (ent.isDirectory()) walk(p, out);
		else if (/\.(ts|js|svelte)$/.test(ent.name) && !ent.name.endsWith('.d.ts')) out.push(p);
	}
	return out;
}

function rel(file) {
	return path.relative(ROOT, file).replaceAll('\\', '/');
}

function extractImports(text) {
	const specs = [];
	const cleaned = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
	const re =
		/(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
	let m;
	while ((m = re.exec(cleaned))) specs.push(m[1] || m[2]);
	return specs;
}

function resolveFile(base) {
	const candidates = [];
	if (/\.(ts|js|svelte|css|json|svg)$/.test(base)) candidates.push(base);
	else {
		candidates.push(base);
		for (const e of ['.ts', '.js', '.svelte.ts', '.svelte.js', '.svelte'])
			candidates.push(base + e);
		for (const e of ['.ts', '.js', '.svelte']) candidates.push(path.join(base, 'index' + e));
	}
	for (const c of candidates) {
		if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
	}
	return null;
}

function resolveSpec(fromFile, spec) {
	if (!spec) return null;
	if (spec.startsWith('$lib/')) return resolveFile(path.join(SRC, 'lib', spec.slice(5)));
	if (spec === '$lib') return resolveFile(path.join(SRC, 'lib'));
	if (spec.startsWith('.')) {
		if (spec.endsWith('/$types') || spec === './$types' || spec === '../$types') return null;
		return resolveFile(path.resolve(path.dirname(fromFile), spec));
	}
	return null;
}

function findCycles(graph) {
	const nodes = [...graph.keys()];
	const WHITE = 0;
	const GRAY = 1;
	const BLACK = 2;
	const color = new Map(nodes.map((n) => [n, WHITE]));
	const stack = [];
	const cycles = [];
	function dfs(u) {
		color.set(u, GRAY);
		stack.push(u);
		for (const v of graph.get(u) || []) {
			if (!graph.has(v)) continue;
			if (color.get(v) === GRAY) cycles.push(stack.slice(stack.indexOf(v)).concat(v));
			else if (color.get(v) === WHITE) dfs(v);
		}
		stack.pop();
		color.set(u, BLACK);
	}
	for (const n of nodes) if (color.get(n) === WHITE) dfs(n);
	return cycles;
}

function reverseGraph(graph) {
	const rev = new Map([...graph.keys()].map((k) => [k, new Set()]));
	for (const [u, deps] of graph) {
		for (const v of deps) if (rev.has(v)) rev.get(v).add(u);
	}
	return rev;
}

function reachableCount(start, adj) {
	const seen = new Set();
	const q = [start];
	while (q.length) {
		const x = q.pop();
		for (const n of adj.get(x) || []) {
			if (!seen.has(n)) {
				seen.add(n);
				q.push(n);
			}
		}
	}
	return seen.size;
}

function coneSize(start, graph) {
	const seen = new Set();
	const q = [start];
	while (q.length) {
		const x = q.pop();
		for (const n of graph.get(x) || []) {
			if (!seen.has(n) && graph.has(n)) {
				seen.add(n);
				q.push(n);
			}
		}
	}
	return seen.size;
}

const files = walk(SRC)
	.map(rel)
	.filter((f) => !isIgnored(f))
	.sort();
const absFiles = files.map((f) => path.join(ROOT, f));

const unassigned = [];
const filePkg = new Map();
for (const f of files) {
	const pkg = assignPackage(f);
	if (!pkg) unassigned.push(f);
	else filePkg.set(f, pkg);
}

const fileDeps = new Map();
const edgeRecords = [];
for (const abs of absFiles) {
	const from = rel(abs);
	const text = fs.readFileSync(abs, 'utf8');
	const deps = [];
	for (const spec of extractImports(text)) {
		const resolved = resolveSpec(abs, spec);
		if (!resolved || !resolved.startsWith(SRC)) continue;
		const to = rel(resolved);
		if (!filePkg.has(from) || !filePkg.has(to)) continue;
		deps.push(to);
		edgeRecords.push({
			fromFile: from,
			toFile: to,
			spec,
			fromPkg: filePkg.get(from).id,
			toPkg: filePkg.get(to).id
		});
	}
	fileDeps.set(from, deps);
}

const packages = PACKAGES.filter((p) => [...filePkg.values()].some((x) => x.id === p.id));
const pkgGraph = new Map(packages.map((p) => [p.id, new Set()]));
const pkgById = new Map(PACKAGES.map((p) => [p.id, p]));
const pkgEdges = [];
const seenPkgEdge = new Set();
for (const e of edgeRecords) {
	if (e.fromPkg === e.toPkg) continue;
	pkgGraph.get(e.fromPkg)?.add(e.toPkg);
	const key = `${e.fromPkg}->${e.toPkg}`;
	if (!seenPkgEdge.has(key)) {
		seenPkgEdge.add(key);
		pkgEdges.push({ from: e.fromPkg, to: e.toPkg, files: [] });
	}
	pkgEdges
		.find((x) => x.from === e.fromPkg && x.to === e.toPkg)
		.files.push(`${e.fromFile} -> ${e.toFile}`);
}

const inversions = [];
const sideViolations = [];
for (const e of pkgEdges) {
	const from = pkgById.get(e.from);
	const to = pkgById.get(e.to);
	if (to.layer > from.layer) {
		inversions.push({ ...e, fromLayer: from.layer, toLayer: to.layer });
	}
	if (!sideAllowed(from, to)) {
		sideViolations.push({ ...e, fromSide: from.side, toSide: to.side });
	}
}

const fileGraph = new Map(
	files.filter((f) => filePkg.has(f)).map((f) => [f, fileDeps.get(f) || []])
);
const fileCycles = findCycles(fileGraph);
const pkgCycles = findCycles(pkgGraph);

const fanIn = new Map(packages.map((p) => [p.id, 0]));
for (const deps of pkgGraph.values()) for (const d of deps) fanIn.set(d, (fanIn.get(d) || 0) + 1);
const rev = reverseGraph(pkgGraph);

const metrics = packages.map((p) => ({
	id: p.id,
	layer: p.layer,
	side: p.side,
	files: files.filter((f) => filePkg.get(f)?.id === p.id).length,
	fanIn: fanIn.get(p.id) || 0,
	fanOut: pkgGraph.get(p.id)?.size || 0,
	blast: reachableCount(p.id, rev),
	cone: coneSize(p.id, pkgGraph),
	deps: [...(pkgGraph.get(p.id) || [])].sort()
}));

const crossLayer = pkgEdges.filter((e) => pkgById.get(e.from).layer !== pkgById.get(e.to).layer);
const sameLayer = pkgEdges.filter((e) => pkgById.get(e.from).layer === pkgById.get(e.to).layer);

const violations = [];
if (unassigned.length) violations.push(`Unassigned source files: ${unassigned.join(', ')}`);
for (const c of fileCycles) violations.push(`File cycle: ${c.join(' -> ')}`);
for (const c of pkgCycles) violations.push(`Package cycle: ${c.join(' -> ')}`);
for (const e of inversions) {
	violations.push(
		`Layer inversion: ${e.from} (L${e.fromLayer}) -> ${e.to} (L${e.toLayer}) via ${e.files[0]}`
	);
}
for (const e of sideViolations) {
	violations.push(
		`Side violation: ${e.from} (${e.fromSide}) -> ${e.to} (${e.toSide}) via ${e.files[0]}`
	);
}

const top = (key) =>
	[...metrics].sort((a, b) => b[key] - a[key] || a.id.localeCompare(b.id)).slice(0, 8);

const report = {
	generatedAt: new Date().toISOString(),
	fileCount: files.length,
	packageCount: packages.length,
	edgeCount: pkgEdges.length,
	crossLayerEdges: crossLayer.length,
	sameLayerEdges: sameLayer.length,
	fileCycles: fileCycles.length,
	packageCycles: pkgCycles.length,
	inversions: inversions.length,
	sideViolations: sideViolations.length,
	unassigned,
	violations,
	metrics,
	edges: pkgEdges,
	topFanIn: top('fanIn'),
	topBlast: top('blast'),
	topCone: top('cone')
};

function textReport() {
	const lines = [];
	lines.push('PostUp package graph');
	lines.push(
		`packages ${report.packageCount}  files ${report.fileCount}  edges ${report.edgeCount}`
	);
	lines.push(
		`cross-layer ${report.crossLayerEdges}  same-layer ${report.sameLayerEdges}  inversions ${report.inversions}  side ${report.sideViolations}  file-cycles ${report.fileCycles}  package-cycles ${report.packageCycles}`
	);
	lines.push('');
	for (const layer of [...LAYERS].reverse()) {
		const members = metrics.filter((m) => m.layer === layer.id);
		if (!members.length) continue;
		lines.push(`Layer ${layer.id} — ${layer.name}`);
		for (const m of members) {
			lines.push(
				`  ${m.id.padEnd(18)} ${m.side.padEnd(6)} files=${String(m.files).padStart(2)} in=${m.fanIn} out=${m.fanOut} blast=${m.blast} cone=${m.cone} -> ${m.deps.join(', ') || '—'}`
			);
		}
	}
	lines.push('');
	lines.push('Most depended upon (fan-in)');
	for (const m of report.topFanIn) lines.push(`  ${m.id} ${m.fanIn}`);
	lines.push('Widest blast radius');
	for (const m of report.topBlast) lines.push(`  ${m.id} ${m.blast}`);
	lines.push('Largest dependency cone');
	for (const m of report.topCone) lines.push(`  ${m.id} ${m.cone}`);
	if (violations.length) {
		lines.push('');
		lines.push('VIOLATIONS');
		for (const v of violations) lines.push(`  - ${v}`);
	} else {
		lines.push('');
		lines.push('OK: zero layer inversions, zero side violations, zero cycles.');
	}
	return lines.join('\n');
}

function markdownReport() {
	const lines = [];
	lines.push('# PostUp layer graph');
	lines.push('');
	lines.push('Generated from real source imports by `npm run check:layers`.');
	lines.push('');
	lines.push(`- Packages: ${report.packageCount}`);
	lines.push(`- Source files: ${report.fileCount}`);
	lines.push(`- Package edges: ${report.edgeCount}`);
	lines.push(`- Cross-layer edges: ${report.crossLayerEdges}`);
	lines.push(`- Same-layer edges: ${report.sameLayerEdges}`);
	lines.push(`- Layer inversions: ${report.inversions}`);
	lines.push(`- Client/server side violations: ${report.sideViolations}`);
	lines.push(`- File cycles: ${report.fileCycles}`);
	lines.push(`- Package cycles: ${report.packageCycles}`);
	lines.push('');
	lines.push('Open [`graph.html`](./graph.html) for the interactive view.');
	lines.push('');
	lines.push('## Layers');
	lines.push('');
	for (const layer of LAYERS) {
		const members = metrics.filter((m) => m.layer === layer.id);
		lines.push(`### Layer ${layer.id} — ${layer.name}`);
		lines.push('');
		if (!members.length) {
			lines.push('_No packages._');
			lines.push('');
			continue;
		}
		lines.push('| Package | Side | Files | Fan-in | Fan-out | Blast | Cone | Depends on |');
		lines.push('| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |');
		for (const m of members) {
			lines.push(
				`| \`${m.id}\` | ${m.side} | ${m.files} | ${m.fanIn} | ${m.fanOut} | ${m.blast} | ${m.cone} | ${m.deps.map((d) => `\`${d}\``).join(', ') || '—'} |`
			);
		}
		lines.push('');
	}
	lines.push('## Cross-layer dependencies');
	lines.push('');
	const byPair = new Map();
	for (const e of crossLayer) {
		const key = `L${pkgById.get(e.from).layer} → L${pkgById.get(e.to).layer}`;
		byPair.set(key, (byPair.get(key) || 0) + 1);
	}
	for (const [k, n] of [...byPair.entries()].sort()) lines.push(`- ${k}: ${n}`);
	lines.push('');
	lines.push('## Most depended upon (fan-in)');
	lines.push('');
	for (const m of report.topFanIn) lines.push(`1. \`${m.id}\` — ${m.fanIn}`);
	lines.push('');
	lines.push('## Widest blast radius');
	lines.push('');
	for (const m of report.topBlast) lines.push(`1. \`${m.id}\` — ${m.blast}`);
	lines.push('');
	lines.push('## Largest dependency cone');
	lines.push('');
	for (const m of report.topCone) lines.push(`1. \`${m.id}\` — ${m.cone}`);
	lines.push('');
	if (violations.length) {
		lines.push('## Violations');
		lines.push('');
		for (const v of violations) lines.push(`- ${v}`);
		lines.push('');
	} else {
		lines.push('## Check');
		lines.push('');
		lines.push('Zero layer inversions, zero client/server side violations, and zero cycles.');
		lines.push('');
	}
	return lines.join('\n');
}

function htmlReport() {
	const payload = {
		layers: LAYERS,
		packages: metrics,
		edges: pkgEdges.map((e) => ({ from: e.from, to: e.to, count: e.files.length })),
		summary: {
			packages: report.packageCount,
			files: report.fileCount,
			edges: report.edgeCount,
			crossLayer: report.crossLayerEdges,
			inversions: report.inversions,
			sideViolations: report.sideViolations,
			fileCycles: report.fileCycles,
			packageCycles: report.packageCycles
		},
		topFanIn: report.topFanIn,
		topBlast: report.topBlast,
		topCone: report.topCone,
		violations
	};
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>PostUp package graph</title>
<style>
	:root { color-scheme: light; --bg: #f4f1ea; --ink: #1f2933; --muted: #667085; --panel: #fffdf8; --line: #d9d3c5; }
	* { box-sizing: border-box; }
	body { margin: 0; font: 14px/1.4 ui-sans-serif, system-ui, sans-serif; background: var(--bg); color: var(--ink); }
	header { display: flex; justify-content: space-between; gap: 16px; align-items: baseline; padding: 16px 20px 8px; }
	h1 { font-size: 18px; margin: 0; }
	.meta { color: var(--muted); }
	.layout { display: grid; grid-template-columns: 1fr 280px; min-height: calc(100vh - 56px); }
	.stage { position: relative; overflow: auto; padding: 8px 12px 24px; }
	aside { border-left: 1px solid var(--line); background: var(--panel); padding: 16px; overflow: auto; }
	aside h2 { font-size: 12px; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); margin: 16px 0 8px; }
	aside ol { margin: 0; padding-left: 18px; }
	.layer { margin: 10px 0 18px; }
	.layer h2 { margin: 0 0 8px; font-size: 12px; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
	.row { display: flex; flex-wrap: wrap; gap: 8px; }
	.pkg { border: 2px solid; border-radius: 10px; background: white; padding: 8px 10px; min-width: 120px; cursor: pointer; }
	.pkg small { display: block; color: var(--muted); }
	.pkg.dim { opacity: .22; }
	.pkg.hot { outline: 2px solid #111; }
	svg.edges { position: absolute; inset: 0; pointer-events: none; overflow: visible; }
	.ok { color: #17663a; }
	.bad { color: #9b1c1c; }
	.legend { display: flex; flex-wrap: wrap; gap: 8px 14px; padding: 0 20px 8px; color: var(--muted); }
	.swatch { display: inline-block; width: 10px; height: 10px; border-radius: 99px; margin-right: 6px; }
</style>
</head>
<body>
<header>
	<div>
		<h1>PostUp package graph</h1>
		<div class="meta">Generated from source imports. Edges run from consumer to dependency. Click a package to trace its cone.</div>
	</div>
	<div class="meta" id="status"></div>
</header>
<div class="legend" id="legend"></div>
<div class="layout">
	<div class="stage" id="stage">
		<svg class="edges" id="edges"></svg>
		<div id="layers"></div>
	</div>
	<aside id="aside"></aside>
</div>
<script>
const DATA = ${JSON.stringify(payload)};
const stage = document.getElementById('stage');
const layersEl = document.getElementById('layers');
const svg = document.getElementById('edges');
const aside = document.getElementById('aside');
const status = document.getElementById('status');
const byId = Object.fromEntries(DATA.packages.map(p => [p.id, p]));
let selected = null;

status.innerHTML = DATA.violations.length
	? '<span class="bad">' + DATA.violations.length + ' violations</span>'
	: '<span class="ok">0 inversions · 0 cycles</span>';
status.innerHTML += ' · ' + DATA.summary.packages + ' packages · ' + DATA.summary.edges + ' edges';

document.getElementById('legend').innerHTML = DATA.layers.map(l =>
	'<span><i class="swatch" style="background:' + l.color + '"></i>L' + l.id + ' ' + l.name + '</span>'
).join('');

const layersHighToLow = [...DATA.layers].sort((a,b) => b.id - a.id);
for (const layer of layersHighToLow) {
	const members = DATA.packages.filter(p => p.layer === layer.id);
	if (!members.length) continue;
	const wrap = document.createElement('section');
	wrap.className = 'layer';
	wrap.innerHTML = '<h2>Layer ' + layer.id + ' — ' + layer.name + ' · ' + members.length + '</h2>';
	const row = document.createElement('div');
	row.className = 'row';
	for (const p of members) {
		const btn = document.createElement('button');
		btn.className = 'pkg';
		btn.dataset.id = p.id;
		btn.style.borderColor = layer.color;
		btn.innerHTML = '<strong>' + p.id + '</strong><small>' + p.side + ' · in ' + p.fanIn + ' · cone ' + p.cone + '</small>';
		btn.onclick = () => { selected = selected === p.id ? null : p.id; draw(); };
		row.appendChild(btn);
	}
	wrap.appendChild(row);
	layersEl.appendChild(wrap);
}

function coneOf(id) {
	const seen = new Set([id]);
	const q = [id];
	while (q.length) {
		const x = q.pop();
		for (const e of DATA.edges) if (e.from === x && !seen.has(e.to)) { seen.add(e.to); q.push(e.to); }
	}
	return seen;
}

function dependentsOf(id) {
	const seen = new Set([id]);
	const q = [id];
	while (q.length) {
		const x = q.pop();
		for (const e of DATA.edges) if (e.to === x && !seen.has(e.from)) { seen.add(e.from); q.push(e.from); }
	}
	return seen;
}

function draw() {
	const focus = selected ? new Set([...coneOf(selected), ...dependentsOf(selected)]) : null;
	for (const el of layersEl.querySelectorAll('.pkg')) {
		el.classList.toggle('hot', el.dataset.id === selected);
		el.classList.toggle('dim', !!(focus && !focus.has(el.dataset.id)));
	}
	const stageBox = stage.getBoundingClientRect();
	svg.setAttribute('width', stage.scrollWidth);
	svg.setAttribute('height', stage.scrollHeight);
	svg.innerHTML = '';
	for (const e of DATA.edges) {
		const a = layersEl.querySelector('[data-id="' + e.from + '"]');
		const b = layersEl.querySelector('[data-id="' + e.to + '"]');
		if (!a || !b) continue;
		const ar = a.getBoundingClientRect();
		const br = b.getBoundingClientRect();
		const x1 = ar.left + ar.width / 2 - stageBox.left + stage.scrollLeft;
		const y1 = ar.bottom - stageBox.top + stage.scrollTop;
		const x2 = br.left + br.width / 2 - stageBox.left + stage.scrollLeft;
		const y2 = br.top - stageBox.top + stage.scrollTop;
		const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		const mid = (y1 + y2) / 2;
		path.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + mid + ', ' + x2 + ' ' + mid + ', ' + x2 + ' ' + y2);
		const active = !focus || (focus.has(e.from) && focus.has(e.to));
		path.setAttribute('fill', 'none');
		path.setAttribute('stroke', active ? '#8a8478' : '#ddd6c8');
		path.setAttribute('stroke-width', active ? '1.2' : '0.6');
		svg.appendChild(path);
	}
	renderAside();
}

function renderAside() {
	const p = selected ? byId[selected] : null;
	const list = (title, rows, key) => '<h2>' + title + '</h2><ol>' + rows.map(r => '<li><code>' + r.id + '</code> ' + r[key] + '</li>').join('') + '</ol>';
	aside.innerHTML =
		'<h2>Workspace overview</h2>' +
		'<div>' + DATA.summary.packages + ' packages · ' + DATA.summary.edges + ' edges</div>' +
		'<div>Cross-layer edges: ' + DATA.summary.crossLayer + '</div>' +
		'<div>Inversions: ' + DATA.summary.inversions + '</div>' +
		'<div>Side violations: ' + DATA.summary.sideViolations + '</div>' +
		'<div>File cycles: ' + DATA.summary.fileCycles + '</div>' +
		(p ? '<h2>Selected</h2><div><strong>' + p.id + '</strong></div><div>Layer ' + p.layer + ' · ' + p.side + '</div><div>Depends on: ' + (p.deps.join(', ') || '—') + '</div><div>Fan-in ' + p.fanIn + ' · blast ' + p.blast + ' · cone ' + p.cone + '</div>' : '<p class="meta">Click a package to trace its cones.</p>') +
		list('Most depended upon', DATA.topFanIn, 'fanIn') +
		list('Widest blast radius', DATA.topBlast, 'blast') +
		list('Largest dependency cone', DATA.topCone, 'cone') +
		(DATA.violations.length ? '<h2>Violations</h2><ol>' + DATA.violations.map(v => '<li>' + v + '</li>').join('') + '</ol>' : '');
}

window.addEventListener('resize', draw);
stage.addEventListener('scroll', draw);
draw();
</script>
</body>
</html>`;
}

const text = textReport();
console.log(text);

if (WRITE) {
	fs.mkdirSync(OUT_DIR, { recursive: true });
	fs.writeFileSync(path.join(OUT_DIR, 'report.md'), markdownReport());
	fs.writeFileSync(path.join(OUT_DIR, 'graph.html'), htmlReport());
	fs.writeFileSync(path.join(OUT_DIR, 'graph.json'), JSON.stringify(report, null, 2));
}

if (violations.length) process.exit(1);
