/** Shared geo helpers used by both the browser and the server. */

/** Miles between two points. Haversine, Earth radius 3959 miles. */
export function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
	const R = 3959;
	const dLat = ((lat2 - lat1) * Math.PI) / 180;
	const dLon = ((lon2 - lon1) * Math.PI) / 180;
	const a =
		Math.sin(dLat / 2) ** 2 +
		Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
	return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Miles between two points. Spherical law of cosines, Earth radius 3959 miles. */
export function cosineMiles(
	a: { latitude: number; longitude: number },
	b: { latitude: number; longitude: number }
): number {
	const R = Math.PI / 180;
	const c =
		Math.cos(a.latitude * R) *
			Math.cos(b.latitude * R) *
			Math.cos((b.longitude - a.longitude) * R) +
		Math.sin(a.latitude * R) * Math.sin(b.latitude * R);
	return 3959 * Math.acos(Math.min(1, c));
}

/** Parse a query-string coordinate. Blank stays missing: Number(null) is 0, a real coordinate. */
export function parseQueryCoord(value: string | null): number {
	if (value == null || value.trim() === '') return Number.NaN;
	return Number(value);
}
