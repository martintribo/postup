import { json } from '@sveltejs/kit';
import { flag } from '$lib/flags';

/** MCP clients may run in a browser, so the discovery, registration and token endpoints allow any origin. No cookies are read on them. */
export const CORS = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'GET, POST, OPTIONS',
	'access-control-allow-headers':
		'authorization, content-type, mcp-protocol-version, mcp-session-id',
	'access-control-expose-headers': 'www-authenticate, mcp-session-id'
};

export const preflight = () => new Response(null, { status: 204, headers: CORS });

export function cors(body: unknown, status = 200, extra: Record<string, string> = {}) {
	return json(body, { status, headers: { ...CORS, 'cache-control': 'no-store', ...extra } });
}

/** The agent API flag also covers MCP and its OAuth endpoints. */
export const mcpOff = () => (flag('agent_api') ? null : new Response('Not found', { status: 404 }));

/** OAuth endpoints take form posts (the spec) or JSON (some clients). */
export async function formOrJson(request: Request): Promise<Record<string, string>> {
	const type = request.headers.get('content-type') ?? '';
	const out: Record<string, string> = {};
	if (type.includes('application/json')) {
		const body = await request.json().catch(() => null);
		if (body && typeof body === 'object')
			for (const [k, v] of Object.entries(body)) if (typeof v === 'string') out[k] = v;
		return out;
	}
	const text = await request.text().catch(() => '');
	for (const [k, v] of new URLSearchParams(text)) out[k] = v;
	return out;
}
