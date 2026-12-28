import type { RequestHandler } from './$types';
import { isOAuthError, registerClient } from '$lib/server/mcp-oauth';
import { cors, mcpOff, preflight } from '$lib/server/oauth-http';
import { rateLimit, tooMany } from '$lib/server/rate-limit';

/** RFC 7591 dynamic client registration. Public clients with loopback or https redirect URIs. */
export const POST: RequestHandler = async (event) => {
	const off = mcpOff();
	if (off) return off;
	const gate = await rateLimit(event, 'oauth.register');
	if (!gate.ok) return tooMany(gate.retryAfterSec);
	const body = await event.request.json().catch(() => null);
	const out = await registerClient(body && typeof body === 'object' ? body : null);
	if (isOAuthError(out))
		return cors({ error: out.error, error_description: out.error_description }, out.status);
	return cors(out, 201);
};
export const OPTIONS: RequestHandler = () => preflight();
