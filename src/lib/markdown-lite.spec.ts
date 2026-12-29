import { describe, expect, it } from 'vitest';
import { renderArticle } from './markdown-lite';

describe('renderArticle', () => {
	it('renders paragraphs, headings, lists, emphasis and https links', () => {
		const html = renderArticle(
			'## Hi\n\nA **bold** and *soft* line\nnext\n\n- one\n- two\n\n1. a\n2. b\n\n[site](https://postup.now/x?a=1&b=2)'
		);
		expect(html).toBe(
			'<h4>Hi</h4><p>A <strong>bold</strong> and <em>soft</em> line<br>next</p><ul><li>one</li><li>two</li></ul><ol><li>a</li><li>b</li></ol><p><a href="https://postup.now/x?a=1&amp;b=2" rel="noopener nofollow ugc" target="_blank">site</a></p>'
		);
	});
	it('escapes HTML and refuses script links and images', () => {
		const html = renderArticle(
			'<script>alert(1)</script> [x](javascript:alert(1)) ![p](https://e.x/p.png) <img src=x onerror=alert(1)>'
		);
		expect(html).not.toMatch(/<script|<img|href="javascript/);
		expect(html).toContain('&lt;script&gt;');
	});
});
