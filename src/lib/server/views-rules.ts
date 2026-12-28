/**
 * Which requests count as a page view, and under what path. Pure, so it is unit-tested;
 * ./views.ts does the counting. Nothing about the visitor is kept: not a cookie, an IP, a user,
 * a referrer or the user agent. Only the path and the day.
 */

/** Distinct paths stored per day. Past that, new paths count under "other". */
export const VIEW_PATHS_PER_DAY = 500;
export const OTHER_PATH = 'other';
const MAX_PATH = 200;

/** Never counted: the API, the admin pages, sign-in plumbing, agent routes, build assets. */
const EXCLUDED = [
	'/api',
	'/admin',
	'/auth',
	'/agent',
	'/_app',
	'/.well-known',
	'/uploads',
	'/__data.json'
];

/**
 * Crawlers, link previews, scripts and headless browsers. A missing user agent counts as a bot.
 * The user agent is only tested here, never stored.
 */
const BOT =
	/bot|crawl|spider|slurp|preview|curl|wget|headless|python|httpclient|http-client|axios|node-fetch|undici|go-http|okhttp|java\/|libwww|scrapy|facebookexternalhit|embedly|whatsapp|lighthouse|pagespeed|pingdom|uptime|monitor|playwright|puppeteer|phantom|selenium|postman|insomnia/i;

export function isBot(userAgent: string | null | undefined): boolean {
	const ua = (userAgent ?? '').trim();
	return !ua || BOT.test(ua);
}

/**
 * The path to count, or null when this path is never counted. Drops the query string and hash
 * and a trailing slash; keeps ids, so /projects/12 stays /projects/12.
 */
export function viewPath(raw: string): string | null {
	if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return null;
	let path = raw.split(/[?#]/, 1)[0];
	try {
		path = decodeURI(path);
	} catch {
		return null;
	}
	if (path.length > 1) path = path.replace(/\/+$/, '');
	if (
		!path ||
		path.length > MAX_PATH ||
		/[\s\\<>"'`]/.test(path) ||
		[...path].some((c) => c.charCodeAt(0) < 32)
	)
		return null;
	if (path.includes('/../') || path.endsWith('/..')) return null;
	if (EXCLUDED.some((p) => path === p || path.startsWith(p + '/'))) return null;
	if (path.endsWith('/__data.json')) return null;
	// A file: favicon.ico, robots.txt, sitemap.xml, an image.
	if (/\.[a-z0-9]{1,5}$/i.test(path)) return null;
	return path;
}

/** A browser loading a page: GET, wants HTML, not a prefetch, not SvelteKit's data request. */
export function isDocumentRequest(r: {
	method: string;
	accept: string | null;
	secFetchDest: string | null;
	purpose: string | null;
	isDataRequest: boolean;
}): boolean {
	if (r.method !== 'GET' || r.isDataRequest) return false;
	if (!(r.accept ?? '').includes('text/html')) return false;
	if (r.secFetchDest && r.secFetchDest !== 'document') return false;
	if (r.purpose && /prefetch|prerender/i.test(r.purpose)) return false;
	return true;
}

/** Views per hour that trigger the optional spike alert. Unset, empty or nonsense means off. */
export function viewsAlertLimit(raw: string | undefined): number | null {
	const n = Number(raw);
	return raw && Number.isInteger(n) && n > 0 ? n : null;
}
