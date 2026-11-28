/**
 * Absolute API origin for the Capacitor bundled shell.
 * The webview origin is local, so /api and /auth must leave the device.
 */
export const API_ORIGIN = String(import.meta.env.VITE_API_ORIGIN || 'https://postup.now').replace(/\/$/, '');

const API_PATH = /^\/(?:api|auth)(?:\/|$)/;

/**
 * Rewrite a same-origin /api or /auth URL onto the API host.
 * Returns null when the request should be left alone.
 */
export function rewriteApiUrl(raw: string, pageOrigin: string, apiOrigin: string = API_ORIGIN): string | null {
	const origin = apiOrigin.replace(/\/$/, '');
	let url: URL;
	try {
		url = new URL(raw, pageOrigin);
	} catch {
		return null;
	}
	if (!API_PATH.test(url.pathname)) return null;
	if (url.origin === origin) return null;
	let page: URL;
	try {
		page = new URL(pageOrigin);
	} catch {
		return null;
	}
	if (url.origin !== page.origin) return null;
	return origin + url.pathname + url.search + url.hash;
}
