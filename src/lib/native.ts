/**
 * Native bridges (M10). Every function is a no-op on the web, so web code can call them freely.
 * Loaded lazily so the web bundle doesn't pay for Capacitor plugins.
 */
import { browser } from '$app/environment';
import { API_ORIGIN, rewriteApiUrl } from './native-api';
import {
	classifySignInError,
	exchangeNativeSession,
	readNativeIdToken,
	type NativeProvider,
	type NativeSignInResult
} from './native-signin';

export type { NativeSignInResult } from './native-signin';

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

/**
 * The live position only when location is already allowed: never shows a permission prompt.
 * For screens that just want to be accurate (distance labels), not ask.
 */
export async function positionIfAllowed(): Promise<{ latitude: number; longitude: number } | null> {
	try {
		if (isNative()) {
			const { Geolocation } = await import('@capacitor/geolocation');
			const perm = await Geolocation.checkPermissions();
			if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') return null;
		} else {
			if (!browser || !navigator.permissions) return null;
			const perm = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
			if (perm.state !== 'granted') return null;
		}
		return await currentPosition();
	} catch {
		return null;
	}
}

type SignInPlugin = {
	authorize?: (options?: { scopes?: string }) => Promise<unknown>;
	signIn?: () => Promise<unknown>;
};

type CapacitorBridge = {
	isPluginAvailable?: (name: string) => boolean;
	registerPlugin?: (name: string) => SignInPlugin;
	Plugins?: Record<string, SignInPlugin | undefined>;
};

const SIGN_IN_PLUGIN: Record<NativeProvider, string> = {
	apple: 'SignInWithApple',
	google: 'GoogleAuth'
};

/**
 * Native Apple or Google sign-in, then POST /api/auth/native.
 * The webview keeps the httpOnly auth-session cookie through CapacitorCookies.
 * No Apple or Google plugin is bundled. `web` and `unavailable` mean the caller
 * should keep the /auth/:provider redirect.
 */
export async function signInWithProvider(provider: NativeProvider): Promise<NativeSignInResult> {
	installApiRewrite();
	if (provider !== 'apple' && provider !== 'google') {
		return { ok: false, reason: 'error', message: 'provider must be apple or google' };
	}
	if (!isNative()) return { ok: false, reason: 'web' };
	const creds = await requestProviderToken(provider);
	if (!creds.ok) return creds;
	return exchangeNativeSession(provider, creds);
}

async function requestProviderToken(
	provider: NativeProvider
): Promise<
	{ ok: true; idToken: string; name?: string } | Exclude<NativeSignInResult, { ok: true }>
> {
	const cap = (window as unknown as { Capacitor?: CapacitorBridge }).Capacitor;
	const pluginName = SIGN_IN_PLUGIN[provider];
	if (!cap?.isPluginAvailable?.(pluginName)) return { ok: false, reason: 'unavailable' };
	const plugin = cap.Plugins?.[pluginName] ?? cap.registerPlugin?.(pluginName);
	const invoke = provider === 'apple' ? plugin?.authorize : plugin?.signIn;
	if (!invoke) return { ok: false, reason: 'unavailable' };
	try {
		const raw =
			provider === 'apple'
				? await plugin?.authorize?.({ scopes: 'email name' })
				: await plugin?.signIn?.();
		const creds = readNativeIdToken(provider, raw);
		if (!creds)
			return {
				ok: false,
				reason: 'error',
				message: 'The sign-in plugin did not return an ID token.'
			};
		return { ok: true, idToken: creds.idToken, ...(creds.name ? { name: creds.name } : {}) };
	} catch (error) {
		return classifySignInError(error);
	}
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
