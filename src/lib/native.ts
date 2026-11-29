/**
 * Native bridges (M10). Every function is a no-op on the web, so web code can call them freely.
 * Loaded lazily so the web bundle doesn't pay for Capacitor plugins.
 */
import { browser } from '$app/environment';
import { API_ORIGIN, rewriteApiUrl } from './native-api';

const PATCHED = '__postupApiRewrite';

/**
 * CapacitorHttp bypasses CORS. CapacitorCookies keeps the httpOnly session
 * cookie (auth-session) that /api/auth/native sets. This wrapper only
 * rewrites /api and /auth; page navigations stay on the local shell.
 * No-op in a normal browser.
 */
export function installApiRewrite(): void {
	if (!browser || !isNative()) return;
	const current = globalThis.fetch;
	if ((current as { [PATCHED]?: boolean })[PATCHED]) return;
	const wrapped = ((input: RequestInfo | URL, init?: RequestInit) => {
		const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
		const next = rewriteApiUrl(raw, location.origin, API_ORIGIN);
		if (!next) return current(input, init);
		const withCreds: RequestInit = { credentials: 'include', ...init };
		if (typeof input === 'string' || input instanceof URL) return current(next, withCreds);
		return current(new Request(next, input), withCreds);
	}) as typeof fetch & { [PATCHED]?: boolean };
	wrapped[PATCHED] = true;
	globalThis.fetch = wrapped;
}

export function isNative(): boolean {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	return browser && !!(window as any).Capacitor?.isNativePlatform?.();
}

/** Register for push and send the device token to the server (join requests, chat). */
export async function registerPush(): Promise<void> {
	installApiRewrite();
	if (!isNative()) return;
	const { PushNotifications } = await import('@capacitor/push-notifications');
	const perm = await PushNotifications.requestPermissions();
	if (perm.receive !== 'granted') return;
	await PushNotifications.addListener('registration', async (t) => {
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		const platform = (window as any).Capacitor.getPlatform();
		await fetch('/api/devices', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: t.value, platform }) });
	});
	await PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
		const url = a.notification.data?.url;
		if (typeof url === 'string' && url.startsWith('/')) location.href = url;
	});
	await PushNotifications.register();
}

/** Native location for "Where are you?"; falls back to the browser API. */
export async function currentPosition(): Promise<{ latitude: number; longitude: number } | null> {
	installApiRewrite();
	if (isNative()) {
		const { Geolocation } = await import('@capacitor/geolocation');
		const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 10000 });
		return { latitude: p.coords.latitude, longitude: p.coords.longitude };
	}
	if (!browser || !navigator.geolocation) return null;
	return new Promise((res) => navigator.geolocation.getCurrentPosition((p) => res({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => res(null), { timeout: 10000 }));
}

/** Deep links: universal/app links for /p/* and /projects/* open in-app. */
export async function listenDeepLinks(): Promise<void> {
	installApiRewrite();
	if (!isNative()) return;
	const { App } = await import('@capacitor/app');
	await App.addListener('appUrlOpen', ({ url }) => {
		const u = new URL(url);
		if (/^\/(p|projects|postups)\//.test(u.pathname)) location.href = u.pathname + u.search;
	});
}

if (browser) installApiRewrite();
