import adapterAuto from '@sveltejs/adapter-auto';
import adapterStatic from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// CAP_MODE=bundled is the Capacitor static shell (build-app/). The default
// build stays on adapter-auto so the website is unchanged.
const bundled = process.env.CAP_MODE === 'bundled';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://svelte.dev/docs/kit/integrations
	// for more information about preprocessors
	preprocess: vitePreprocess(),
	kit: {
		adapter: bundled
			? adapterStatic({
					pages: 'build-app',
					assets: 'build-app',
					fallback: 'index.html',
					strict: false
				})
			: adapterAuto(),
		// Do not prerender. The bundled shell is a client fallback over /api.
		...(bundled ? { prerender: { entries: [], crawl: false } } : {}),
		// Cross-site form checks live in src/lib/server/csrf.ts (hooks.server.ts) so OAuth's token
		// endpoint can take a form post with no Origin. '*' turns SvelteKit's own check off.
		csrf: { trustedOrigins: ['*'] }
	}
};

export default config;
