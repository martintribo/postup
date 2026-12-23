import { getCafePicks } from '$lib/api/client';
import { parseQueryCoord } from '$lib/geo';

export const ssr = false;

/** Where-search: the same picker, opened on the search field. Map links still pass a prefill. */
export const load = async ({ fetch, url }) => {
	const picks = await getCafePicks(fetch, url.searchParams.get('q') || undefined);
	return {
		...picks,
		q: url.searchParams.get('q') || '',
		prefill: {
			mapboxId: url.searchParams.get('mapboxId') || '',
			googlePlaceId: url.searchParams.get('googlePlaceId') || '',
			name: url.searchParams.get('name') || '',
			address: url.searchParams.get('address') || '',
			latitude: parseQueryCoord(url.searchParams.get('lat')),
			longitude: parseQueryCoord(url.searchParams.get('lng'))
		}
	};
};
