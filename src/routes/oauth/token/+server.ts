import type { RequestHandler } from './$types';
import { exchangeToken, isOAuthError } from '$lib/server/mcp-oauth';
import { cors, formOrJson, mcpOff, preflight } from '$lib/server/oauth-http';
import { rateLimit, tooMany } from '$lib/server/rate-limit';

/** Authorization code (with PKCE) and refresh token grants. */
export const POST: RequestHandler = async (event) => {
	const off = mcpOff();
	if (off) return off;
	const gate = await rateLimit(event, 'oauth.token');
	if (!gate.ok) return tooMany(gate.retryAfterSec);
	const out = await exchangeToken(await formOrJson(event.request), event.url.origin);
	if (isOAuthError(out))
		return cors({ error: out.error, error_description: out.error_description }, out.status);
	return cors(out, 200, { pragma: 'no-cache' });
};
export const OPTIONS: RequestHandler = () => preflight();
