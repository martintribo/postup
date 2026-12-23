#!/usr/bin/env node
/**
 * Extract named functions from PostUp application code.
 * Covers TypeScript, JavaScript, and Svelte component scripts under src/.
 * Tests, Storybook stories, and declaration files are skipped.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const SKIP_FILE = (rel) =>
	rel.endsWith('.d.ts') ||
	rel.endsWith('.spec.ts') ||
	rel.endsWith('.test.ts') ||
	rel.endsWith('.spec.js') ||
	rel.endsWith('.test.js') ||
	rel.endsWith('.stories.svelte') ||
	rel.includes('.svelte.spec.') ||
	rel.includes('.svelte.test.');

function walk(dir, out = []) {
	for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, ent.name);
		if (ent.isDirectory()) walk(full, out);
		else out.push(full);
	}
	return out;
}

function svelteScripts(source) {
	const scripts = [];
	const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
	let m;
	while ((m = re.exec(source))) {
		const attrs = m[1] || '';
		const body = m[2] || '';
		const before = source.slice(0, m.index + m[0].indexOf('>') + 1);
		const startLine = before.split('\n').length;
		scripts.push({
			body,
			startLine,
			module: /\bcontext\s*=\s*["']module["']/.test(attrs)
		});
	}
	return scripts;
}

function lineOf(sf, pos, lineOffset) {
	return sf.getLineAndCharacterOfPosition(pos).line + 1 + lineOffset;
}

function textOf(sf, node) {
	return node.getText(sf);
}

function isFunctionLike(node) {
	return (
		ts.isFunctionDeclaration(node) ||
		ts.isFunctionExpression(node) ||
		ts.isArrowFunction(node) ||
		ts.isMethodDeclaration(node) ||
		ts.isConstructorDeclaration(node) ||
		ts.isGetAccessorDeclaration(node) ||
		ts.isSetAccessorDeclaration(node)
	);
}

function assignedName(node) {
	const p = node.parent;
	if (!p) return null;
	if (ts.isVariableDeclaration(p) && p.initializer === node && ts.isIdentifier(p.name)) {
		return p.name.text;
	}
	if (ts.isPropertyAssignment(p) && p.initializer === node) {
		if (ts.isIdentifier(p.name)) return p.name.text;
		if (ts.isStringLiteral(p.name)) return p.name.text;
	}
	if (
		ts.isBinaryExpression(p) &&
		p.right === node &&
		p.operatorToken.kind === ts.SyntaxKind.EqualsToken
	) {
		if (ts.isIdentifier(p.left)) return p.left.text;
		if (ts.isPropertyAccessExpression(p.left)) return p.left.name.text;
	}
	if (ts.isExportAssignment(p) && p.expression === node) return 'default';
	return null;
}

function functionName(node) {
	if (
		ts.isFunctionDeclaration(node) ||
		ts.isMethodDeclaration(node) ||
		ts.isConstructorDeclaration(node)
	) {
		if (node.name && ts.isIdentifier(node.name)) return node.name.text;
		if (ts.isConstructorDeclaration(node)) return 'constructor';
		return node.name ? node.name.getText() : null;
	}
	if (ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
		const prefix = ts.isGetAccessorDeclaration(node) ? 'get ' : 'set ';
		return prefix + (node.name ? node.name.getText() : 'anonymous');
	}
	if (node.name && ts.isIdentifier(node.name)) return node.name.text;
	return assignedName(node);
}

function enclosingName(node) {
	let p = node.parent;
	while (p) {
		if (isFunctionLike(p)) {
			const n = functionName(p);
			if (n) return n;
		}
		if (ts.isClassDeclaration(p) && p.name) return p.name.text;
		p = p.parent;
	}
	return null;
}

function signatureOf(sf, node) {
	const params = node.parameters ? node.parameters.map((p) => p.getText(sf)).join(', ') : '';
	const ret = node.type ? `: ${node.type.getText(sf)}` : '';
	const asyncKw = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)
		? 'async '
		: '';
	return `${asyncKw}(${params})${ret}`;
}

function jsdocOf(sf, node) {
	const host = ts.isVariableDeclaration(node.parent)
		? (node.parent.parent?.parent ?? node.parent)
		: node;
	const ranges =
		ts.getLeadingCommentRanges(sf.getFullText(), host.getFullStart?.() ?? node.getFullStart()) ||
		[];
	const docs = [];
	for (const r of ranges) {
		const c = sf.getFullText().slice(r.pos, r.end).trim();
		if (c.startsWith('/**') || c.startsWith('//')) docs.push(c);
	}
	return docs.join('\n');
}

function collectFromSourceFile(sf, fileRel, lineOffset, functions) {
	const visit = (node) => {
		if (isFunctionLike(node) && node.body) {
			const name = functionName(node);
			if (name) {
				const start = lineOf(sf, node.getStart(sf), lineOffset);
				const end = lineOf(sf, node.getEnd(), lineOffset);
				const parentFn = enclosingName(node);
				const idBase = `${fileRel}:${name}:${start}`;
				functions.push({
					id: idBase,
					name,
					file: fileRel,
					startLine: start,
					endLine: end,
					lines: end - start + 1,
					exported: Boolean(
						node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ||
						(ts.isVariableDeclaration(node.parent) &&
							node.parent.parent?.parent &&
							ts.isVariableStatement(node.parent.parent.parent) &&
							node.parent.parent.parent.modifiers?.some(
								(m) => m.kind === ts.SyntaxKind.ExportKeyword
							))
					),
					parent: parentFn,
					signature: signatureOf(sf, node),
					jsdoc: jsdocOf(sf, node),
					source: textOf(sf, node)
				});
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(sf);
}

export function extractFunctions(root = ROOT) {
	const files = walk(path.join(root, 'src'))
		.map((f) => path.relative(root, f).replaceAll('\\', '/'))
		.filter((rel) => /\.(ts|js|svelte)$/.test(rel) && !SKIP_FILE(rel))
		.sort();

	const functions = [];
	for (const rel of files) {
		const full = path.join(root, rel);
		const source = fs.readFileSync(full, 'utf8');
		if (rel.endsWith('.svelte')) {
			for (const script of svelteScripts(source)) {
				const kind = script.body.includes('lang="ts"') ? ts.ScriptKind.TS : ts.ScriptKind.TS;
				const sf = ts.createSourceFile(
					rel + '.ts',
					script.body,
					ts.ScriptTarget.Latest,
					true,
					kind
				);
				collectFromSourceFile(sf, rel, script.startLine - 1, functions);
			}
		} else {
			const kind = rel.endsWith('.js') ? ts.ScriptKind.JS : ts.ScriptKind.TS;
			const sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, kind);
			collectFromSourceFile(sf, rel, 0, functions);
		}
	}

	// Deduplicate identical ids if a name repeats on the same line (rare).
	const seen = new Map();
	for (const fn of functions) {
		const n = (seen.get(fn.id) || 0) + 1;
		seen.set(fn.id, n);
		if (n > 1) fn.id = `${fn.id}#${n}`;
	}
	return { files, functions };
}

function main() {
	const outPath = process.argv[2] || path.join(ROOT, 'docs/duplicates/functions.json');
	const { files, functions } = extractFunctions();
	fs.mkdirSync(path.dirname(outPath), { recursive: true });
	fs.writeFileSync(
		outPath,
		JSON.stringify(
			{
				generatedAt: new Date().toISOString(),
				root: 'src',
				fileCount: files.length,
				functionCount: functions.length,
				functions
			},
			null,
			2
		) + '\n'
	);
	console.log(
		`extracted ${functions.length} functions from ${files.length} files -> ${path.relative(ROOT, outPath)}`
	);
}

const isDirect =
	process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) main();
