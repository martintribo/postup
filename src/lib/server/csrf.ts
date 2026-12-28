/**
 * Our own cross-site form check, in place of SvelteKit's (svelte.config.js turns that one off).
 * SvelteKit refuses every form-type POST whose Origin is missing or foreign, and only outside
 * dev. That broke OAuth: MCP clients post the token exchange as a form with no Origin, as
 * OAuth 2.1 says. This keeps the same rule for every route, in dev too, except:
 *   - the OAuth machine endpoints, which never read cookies, so CSRF can't reach them;
 *   - requests that carry an Authorization header, which a browser form can't send (agent and MCP calls).
 * /oauth/authorize (the consent form) and every app form stay protected.
 */

const FORM_TYPES = [
	'application/x-www-form-urlencoded',
	'multipart/form-data',
	'text/plain',
	'application/x-sveltekit-formdata'
];
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
/** Sign in with Apple returns through a cross-site form POST. */
export const TRUSTED_ORIGINS = ['https://appleid.apple.com'];
/** Machine-to-machine OAuth endpoints (no cookies are read there). */
export const CSRF_EXEMPT_PATHS = ['/oauth/token', '/oauth/revoke', '/oauth/register'];

function isForm(request: Request): boolean {
	const type = (request.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();
	return FORM_TYPES.includes(type);
}

/** True when the request is a cross-site form submission we refuse. */
export function crossSiteForm(request: Request, url: URL): boolean {
	if (!UNSAFE.has(request.method) || !isForm(request)) return false;
	const origin = request.headers.get('origin');
	if (origin === url.origin || (origin && TRUSTED_ORIGINS.includes(origin))) return false;
	if (CSRF_EXEMPT_PATHS.includes(url.pathname)) return false;
	if (request.headers.get('authorization')) return false;
	return true;
}
