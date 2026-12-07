import type { PageLoad } from './$types';

/** Static legal page. No server data, so it renders the same in the bundled app shell. */
export const load: PageLoad = () => ({
	title: 'Privacy Policy',
	description: 'What PostUp stores, who it shares it with, and how to delete it.',
	noTabs: true
});
