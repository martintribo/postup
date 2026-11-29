import { getCafePicks } from '$lib/api/client';

export const ssr = false;

/** Where: cafes near you, closest first. */
export const load = async ({ fetch, url }) => getCafePicks(fetch, url.searchParams.get('q') || undefined);
