import type { PageLoad } from './$types';

/** Static legal page. No server data, so it renders the same in the bundled app shell. */
export const load: PageLoad = () => ({
	title: 'Terms of Service',
	description: 'The rules for using PostUp.',
	noTabs: true
});
