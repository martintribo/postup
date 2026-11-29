import { getCafePicks } from '$lib/api/client';

export const ssr = false;

function coord(value: string | null): number {
	if (value == null || value.trim() === '') return Number.NaN;
	return Number(value);
}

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
			latitude: coord(url.searchParams.get('lat')),
			longitude: coord(url.searchParams.get('lng'))
		}
	};
};
