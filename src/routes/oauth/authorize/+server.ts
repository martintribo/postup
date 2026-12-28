import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	checkAuthorize,
	issueCode,
	SCOPE_TEXT,
	type AuthorizeRequest
} from '$lib/server/mcp-oauth';
import { mcpOff } from '$lib/server/oauth-http';

/**
 * The owner approves an MCP client. Signed out: sign in first (normal PostUp sign-in), then come
 * back here. The approval form posts to this same URL; SvelteKit's CSRF check refuses a
 * cross-site form post, and the request is checked again before any code is issued.
 */

const esc = (s: string) =>
	s.replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
	);

function page(title: string, body: string, status = 200) {
	return new Response(
		`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · PostUp</title><meta name="robots" content="noindex">
<style>
body{font:16px/1.45 system-ui,-apple-system,sans-serif;margin:0;background:#f6f7f5;color:#111}
main{max-width:440px;margin:0 auto;padding:28px 18px}
.card{background:#fff;border:1px solid #e3e5e1;border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:12px}
h1{font-size:1.3rem;margin:0}.mu{color:#5d635c;font-size:.92rem}ul{margin:0;padding-left:18px}
label{display:flex;gap:10px;align-items:flex-start}button{font:inherit;font-weight:700;height:48px;border-radius:12px;border:0;cursor:pointer}
.ok{background:#0f9d63;color:#fff}.no{background:#eceeea;color:#111}.row{display:flex;flex-direction:column;gap:8px}
code{font-size:.85rem;word-break:break-all}
</style></head><body><main><div class="card">${body}</div></main></body></html>`,
		{
			status,
			headers: {
				'content-type': 'text/html; charset=utf-8',
				'cache-control': 'no-store',
				'x-frame-options': 'DENY',
				'content-security-policy': "frame-ancestors 'none'"
			}
		}
	);
}

function consent(req: AuthorizeRequest, params: URLSearchParams, username: string) {
	const hidden = [...params]
		.map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
		.join('');
	const host = new URL(req.redirectUri).host;
	const canPublish = req.agentScope !== 'read';
	return page(
		'Connect an agent',
		`<h1>Connect ${esc(req.client.name)} to PostUp?</h1>
<p class="mu">Signed in as @${esc(username)}. It will be able to:</p>
<ul><li>${esc(SCOPE_TEXT[req.agentScope])}.</li><li>Nothing it drafts is public until you approve it on /drafts.</li></ul>
<form method="post" class="row" data-testid="consent">${hidden}
${canPublish ? '<label><input type="checkbox" name="auto_publish" value="1"><span>Let it publish project updates without review <span class="mu">(off is safer; you can change this later on /drafts)</span></span></label>' : ''}
<button class="ok" name="decision" value="approve">Approve</button>
<button class="no" name="decision" value="deny">Deny</button>
</form>
<p class="mu">You'll go back to <code>${esc(host)}</code>. Revoke it any time on /drafts → Agent tokens.</p>`
	);
}

async function handle(
	url: URL,
	params: URLSearchParams,
	locals: App.Locals,
	decision: string | null,
	autoPublish: boolean
) {
	const off = mcpOff();
	if (off) return off;
	const req = await checkAuthorize(params, url.origin);
	if ('show' in req)
		return page(
			'Cannot connect',
			`<h1>Cannot connect this agent</h1><p>${esc(req.show.error_description)}</p>`,
			400
		);
	if ('redirect' in req) redirect(302, req.redirect);
	if (!locals.user)
		redirect(302, `/login?next=${encodeURIComponent(`/oauth/authorize?${params}`)}`);
	if (decision === 'approve')
		redirect(302, await issueCode(req, locals.user.id, autoPublish && req.agentScope !== 'read'));
	if (decision === 'deny') {
		const u = new URL(req.redirectUri);
		u.searchParams.set('error', 'access_denied');
		u.searchParams.set('error_description', 'The owner declined');
		if (req.state) u.searchParams.set('state', req.state);
		redirect(302, u.toString());
	}
	return consent(req, params, locals.user.username);
}

export const GET: RequestHandler = ({ url, locals }) =>
	handle(url, url.searchParams, locals, null, false);

export const POST: RequestHandler = async ({ url, locals, request }) => {
	const form = await request.formData();
	const params = new URLSearchParams();
	for (const [k, v] of form)
		if (typeof v === 'string' && k !== 'decision' && k !== 'auto_publish') params.set(k, v);
	return handle(
		url,
		params,
		locals,
		String(form.get('decision') ?? ''),
		form.get('auto_publish') === '1'
	);
};
