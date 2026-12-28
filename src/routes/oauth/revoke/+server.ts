import type { RequestHandler } from './$types';
import { revokeToken } from '$lib/server/mcp-oauth';
import { CORS, formOrJson, mcpOff, preflight } from '$lib/server/oauth-http';

/** RFC 7009. Answers 200 whether or not the token existed. */
export const POST: RequestHandler = async ({ request }) => {
	const off = mcpOff();
	if (off) return off;
	const f = await formOrJson(request);
	await revokeToken(f.token ?? '');
	return new Response(null, { status: 200, headers: CORS });
};
export const OPTIONS: RequestHandler = () => preflight();
