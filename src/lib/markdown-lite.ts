/**
 * A small, safe markdown subset for update articles: paragraphs, line breaks, `#`-`###`
 * headings, `-`/`*`/`1.` lists, **bold**, *italic*, `code`, and [links](https://…). Everything
 * is HTML-escaped first; links must be http(s) and open with rel="noopener nofollow ugc".
 * Images in an article are dropped (media goes in the update's media list).
 */
const esc = (s: string) =>
	s.replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
	);

function inline(s: string): string {
	let t = esc(s.replace(/!\[[^\]]*\]\([^)]*\)/g, ''));
	t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
	t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
	t = t.replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, '$1<em>$2</em>');
	t = t.replace(
		/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
		(_m, text: string, href: string) =>
			`<a href="${href}" rel="noopener nofollow ugc" target="_blank">${text}</a>`
	);
	return t;
}

export function renderArticle(md: string): string {
	const out: string[] = [];
	const blocks = md.replace(/\r\n?/g, '\n').split(/\n{2,}/);
	for (const raw of blocks) {
		const block = raw.trim();
		if (!block) continue;
		const lines = block.split('\n');
		const h = /^(#{1,3})\s+(.*)$/.exec(block);
		if (h && lines.length === 1) {
			const level = Math.min(h[1].length + 2, 5);
			out.push(`<h${level}>${inline(h[2])}</h${level}>`);
			continue;
		}
		if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
			out.push(
				`<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*]\s+/, ''))}</li>`).join('')}</ul>`
			);
			continue;
		}
		if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
			out.push(
				`<ol>${lines.map((l) => `<li>${inline(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>`).join('')}</ol>`
			);
			continue;
		}
		const text = lines.map(inline).join('<br>');
		if (text) out.push(`<p>${text}</p>`);
	}
	return out.join('');
}
