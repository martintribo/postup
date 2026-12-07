import { config } from '$lib/config';

export interface GeoLocation {
	latitude: number;
	longitude: number;
	city?: string;
	country?: string;
	source: 'edge' | 'default';
}

/**
 * Best guess at where the visitor is, used only until the browser grants location.
 * Order: Vercel edge geo headers -> launch area. No third-party IP lookup: the old ip-api.com
 * fallback sent the visitor's IP over plain HTTP, and its free tier is non-commercial only.
 */
export async function guessLocation(headers: Headers): Promise<GeoLocation> {
	const lat = Number(headers.get('x-vercel-ip-latitude'));
	const lng = Number(headers.get('x-vercel-ip-longitude'));
	if (headers.get('x-vercel-ip-latitude') && headers.get('x-vercel-ip-longitude') && Number.isFinite(lat) && Number.isFinite(lng)) {
		const city = headers.get('x-vercel-ip-city');
		return {
			latitude: lat,
			longitude: lng,
			city: city ? decodeURIComponent(city) : undefined,
			country: headers.get('x-vercel-ip-country') ?? undefined,
			source: 'edge'
		};
	}
	const a = config.launchArea;
	return { latitude: a.latitude, longitude: a.longitude, city: a.name, source: 'default' };
}
