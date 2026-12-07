import { env } from '$env/dynamic/private';

/**
 * The server's Mapbox token: the secret MAPBOX_ACCESS_TOKEN only. There is deliberately no
 * PUBLIC_ fallback, because a public token ships to browsers and can be lifted and billed.
 * Null means Mapbox is skipped (no neighborhood name, no Mapbox cafe metadata).
 */
export function mapboxToken(): string | null {
	return env.MAPBOX_ACCESS_TOKEN?.trim() || null;
}
