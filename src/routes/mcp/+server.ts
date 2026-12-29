import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { validateMcpToken } from '$lib/server/mcp-oauth';
import { handleRpc } from '$lib/server/mcp';
import { CORS, mcpOff, preflight } from '$lib/server/oauth-http';
import { rateLimitSubject } from '$lib/server/rate-limit';

/**
 * PostUp's MCP server (Streamable HTTP). Every POST carries one JSON-RPC message or a batch and
 * gets a JSON answer; there is no server-to-client stream, so GET answers 405. Auth is an OAuth
 * access token from /oauth/token (or a plain agent token). Without one: 401 with the
 * protected-resource metadata link, which is how MCP clients discover the OAuth flow.
 */

function unauthorized(origin: string, error?: string) {
	const meta = `${origin}/.well-known/oauth-protected-resource/mcp`;
	const challenge = `Bearer resource_metadata="${meta}"${error ? `, error="${error}"` : ''}`;
	return json(
		{ error: 'Sign in through OAuth to use the PostUp MCP server' },
		{ status: 401, headers: { ...CORS, 'www-authenticate': challenge } }
	);
}

export const POST: RequestHandler = async ({ request, url }) => {
	const off = mcpOff();
	if (off) return off;
	const header = request.headers.get('authorization') ?? '';
	const bearer = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim() ?? '';
	if (!bearer) return unauthorized(url.origin);
	const agent = await validateMcpToken(bearer);
	if (!agent) return unauthorized(url.origin, 'invalid_token');

	const gate = await rateLimitSubject('mcp.call', agent.agentSessionId);
	if (!gate.ok) {
		return json(
			{
				jsonrpc: '2.0',
				id: null,
				error: { code: -32000, message: 'Too many requests; slow down' }
			},
			{ status: 429, headers: { ...CORS, 'retry-after': String(gate.retryAfterSec) } }
		);
	}

	const body = await request.json().catch(() => undefined);
	if (body === undefined)
		return json(
			{ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
			{ status: 400, headers: CORS }
		);
	const messages = Array.isArray(body) ? body : [body];
	const answers = [];
	for (const m of messages.slice(0, 20)) {
		const a = await handleRpc(agent, m, { origin: url.origin });
		if (a) answers.push(a);
	}
	// Only notifications or responses: accepted, nothing to say.
	if (!answers.length) return new Response(null, { status: 202, headers: CORS });
	return json(Array.isArray(body) ? answers : answers[0], {
		headers: { ...CORS, 'cache-control': 'no-store' }
	});
};

export const GET: RequestHandler = () =>
	new Response('This MCP server answers POST only (no event stream).', {
		status: 405,
		headers: { ...CORS, allow: 'POST, OPTIONS' }
	});
export const DELETE: RequestHandler = () =>
	new Response(null, { status: 405, headers: { ...CORS, allow: 'POST, OPTIONS' } });
export const OPTIONS: RequestHandler = () => preflight();
