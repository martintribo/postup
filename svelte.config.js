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
		// Sign in with Apple returns via a cross-site form POST.
		csrf: { trustedOrigins: ['https://appleid.apple.com'] }
	}
};

export default config;
