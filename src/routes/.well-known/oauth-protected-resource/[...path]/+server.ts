import type { RequestHandler } from './$types';
import { protectedResourceMetadata } from '$lib/server/mcp-oauth';
import { cors, mcpOff, preflight } from '$lib/server/oauth-http';

/** RFC 9728 metadata for /mcp, at the root and at /.well-known/oauth-protected-resource/mcp. */
export const GET: RequestHandler = ({ url }) =>
	mcpOff() ?? cors(protectedResourceMetadata(url.origin));
export const OPTIONS: RequestHandler = () => preflight();
