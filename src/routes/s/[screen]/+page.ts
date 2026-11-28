import { error } from '@sveltejs/kit';
import { screenById } from '$lib/screens';
import type { PageLoad } from './$types';

/** Placeholder for every model screen. Names the screen. Does not use a server load. */
export const load: PageLoad = ({ params }) => {
	const screen = screenById(params.screen);
	if (!screen) error(404, 'Unknown screen');
	return { screen };
};
