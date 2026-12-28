import type { RequestHandler } from './$types';
import { authorizationServerMetadata } from '$lib/server/mcp-oauth';
import { cors, mcpOff, preflight } from '$lib/server/oauth-http';

/** RFC 8414 metadata. The issuer is the site origin, so the path suffix is ignored. */
export const GET: RequestHandler = ({ url }) =>
	mcpOff() ?? cors(authorizationServerMetadata(url.origin));
export const OPTIONS: RequestHandler = () => preflight();
