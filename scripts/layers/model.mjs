/**
 * Layer model for PostUp.
 *
 * Layer 0 is the bottom (foundations). Higher numbers sit above.
 * A package may depend on its own layer or a lower layer. It may not depend upward.
 * Client packages may not import server packages, and server packages may not import client packages.
 */

export const LAYERS = [
	{ id: 0, name: 'Foundations & vocabulary', color: '#3b82c4' },
	{ id: 1, name: 'Shared contracts', color: '#d97757' },
	{ id: 2, name: 'Platform adapters', color: '#3d9a6a' },
	{ id: 3, name: 'Runtime services', color: '#c9a227' },
	{ id: 4, name: 'Capabilities & UI primitives', color: '#c45b8c' },
	{ id: 5, name: 'Domain', color: '#2f8f6b' },
	{ id: 6, name: 'Composition', color: '#6b5ea8' },
	{ id: 7, name: 'App shell', color: '#3f6f4a' }
];

/** @typedef {'shared' | 'client' | 'server' | 'app'} Side */

/**
 * Package catalog. `match` is tested against the repo-relative path.
 * First matching rule wins, so list specific paths before broad ones.
 *
 * @type {{ id: string, layer: number, side: Side, title: string, match: (file: string) => boolean }[]}
 */
export const PACKAGES = [
	{
		id: 'hooks',
		layer: 7,
		side: 'server',
		title: 'hooks',
		match: (f) => f === 'src/hooks.server.ts' || f === 'src/hooks.client.ts'
	},
	{
		id: 'routes-api',
		layer: 7,
		side: 'server',
		title: 'routes-api',
		match: (f) => f.startsWith('src/routes/api/')
	},
	{
		id: 'routes-auth',
		layer: 7,
		side: 'server',
		title: 'routes-auth',
		match: (f) => f.startsWith('src/routes/auth/')
	},
	{
		id: 'routes-admin',
		layer: 7,
		side: 'client',
		title: 'routes-admin',
		match: (f) => f.startsWith('src/routes/admin/')
	},
	{
		id: 'routes-agent',
		layer: 7,
		side: 'server',
		title: 'routes-agent',
		match: (f) => f.startsWith('src/routes/agent/')
	},
	{
		id: 'routes-pages',
		layer: 7,
		side: 'client',
		title: 'routes-pages',
		match: (f) => f.startsWith('src/routes/')
	},
	{
		id: 'stories',
		layer: 7,
		side: 'client',
		title: 'stories',
		match: (f) => f.startsWith('src/stories/') || f === 'src/demo.spec.ts'
	},

	{
		id: 'feature-ui',
		layer: 6,
		side: 'client',
		title: 'feature-ui',
		match: (f) => f.startsWith('src/lib/components/') && !f.startsWith('src/lib/components/ui/')
	},
	{
		id: 'ui',
		layer: 4,
		side: 'client',
		title: 'ui',
		match: (f) => f.startsWith('src/lib/components/ui/')
	},

	{
		id: 'server-views',
		layer: 6,
		side: 'server',
		title: 'server-views',
		match: (f) =>
			[
				'src/lib/server/browse-view.ts',
				'src/lib/server/postup-page.ts',
				'src/lib/server/project-page.ts'
			].includes(f)
	},
	{
		id: 'server-agent',
		layer: 5,
		side: 'server',
		title: 'server-agent',
		match: (f) => f.startsWith('src/lib/server/agent-live')
	},
	{
		id: 'server-content',
		layer: 5,
		side: 'server',
		title: 'server-content',
		match: (f) => /^src\/lib\/server\/(feed|projects-view|place-history)(\.|$)/.test(f)
	},
	{
		id: 'server-people',
		layer: 5,
		side: 'server',
		title: 'server-people',
		match: (f) => f.startsWith('src/lib/server/profile')
	},
	{
		id: 'server-postups',
		layer: 5,
		side: 'server',
		title: 'server-postups',
		match: (f) => /^src\/lib\/server\/(postups|postup-manage|join|chat)(\.|$)/.test(f)
	},
	{
		id: 'server-safety',
		layer: 4,
		side: 'server',
		title: 'server-safety',
		match: (f) => /^src\/lib\/server\/(safety|privacy)(\.|$)/.test(f)
	},
	{
		id: 'server-media',
		layer: 4,
		side: 'server',
		title: 'server-media',
		match: (f) => /^src\/lib\/server\/(uploads|push|notify)(\.|$)/.test(f)
	},
	{
		id: 'server-location',
		layer: 4,
		side: 'server',
		title: 'server-location',
		match: (f) => f.startsWith('src/lib/server/location')
	},
	{
		id: 'server-auth',
		layer: 3,
		side: 'server',
		title: 'server-auth',
		match: (f) =>
			/^src\/lib\/server\/(auth|oauth|sso|password-auth|native-auth|agent-token-ttl)(\.|$)/.test(f)
	},
	{
		id: 'server-platform',
		layer: 3,
		side: 'server',
		title: 'server-platform',
		match: (f) =>
			/^src\/lib\/server\/(rate-limit|paid|paid-db|geocode|mapbox|guess-location|recent|places)(\.|$)/.test(
				f
			)
	},
	{
		id: 'db',
		layer: 2,
		side: 'server',
		title: 'db',
		match: (f) => f.startsWith('src/lib/server/db/')
	},
	{
		id: 'deploy-guard',
		layer: 2,
		side: 'server',
		title: 'deploy-guard',
		match: (f) => f.startsWith('src/lib/server/deploy-guard')
	},

	{
		id: 'api-client',
		layer: 3,
		side: 'client',
		title: 'api-client',
		match: (f) => f.startsWith('src/lib/api/') || f === 'src/lib/projects/api.ts'
	},
	{
		id: 'session-ui',
		layer: 3,
		side: 'client',
		title: 'session-ui',
		match: (f) => f.startsWith('src/lib/signin.svelte') || f === 'src/lib/gate.ts'
	},
	{
		id: 'native',
		layer: 2,
		side: 'client',
		title: 'native',
		match: (f) => /^src\/lib\/native(-api|-signin)?(\.|$)/.test(f)
	},
	{
		id: 'maps-sdk',
		layer: 2,
		side: 'client',
		title: 'maps-sdk',
		match: (f) => f === 'src/lib/google-maps.ts'
	},
	{ id: 'theme', layer: 2, side: 'client', title: 'theme', match: (f) => f === 'src/lib/theme.ts' },

	{
		id: 'contracts',
		layer: 1,
		side: 'shared',
		title: 'contracts',
		match: (f) => f.startsWith('src/lib/contracts/') || f === 'src/lib/projects/types.ts'
	},
	{
		id: 'projects-rank',
		layer: 1,
		side: 'shared',
		title: 'projects-rank',
		match: (f) => f.startsWith('src/lib/projects/rank')
	},
	{
		id: 'foundation',
		layer: 0,
		side: 'shared',
		title: 'foundation',
		match: (f) =>
			/^src\/lib\/(time|flags|config|screens|share)(\.|$)/.test(f) ||
			f.startsWith('src/lib/browse/')
	},
	{
		id: 'styles',
		layer: 0,
		side: 'shared',
		title: 'styles',
		match: (f) => f.startsWith('src/lib/styles/')
	},
	{
		id: 'lib-index',
		layer: 0,
		side: 'shared',
		title: 'lib-index',
		match: (f) => f === 'src/lib/index.ts'
	}
];

/** Files that are source but intentionally outside the package graph. */
export function isIgnored(file) {
	return file.endsWith('.d.ts') || file.includes('/$types');
}

export function assignPackage(file) {
	for (const pkg of PACKAGES) {
		if (pkg.match(file)) return pkg;
	}
	return null;
}

export function layerById(id) {
	return LAYERS.find((l) => l.id === id);
}

/** Whether `from` is allowed to import `to` under the side rule. */
export function sideAllowed(from, to) {
	if (to.side === 'shared') return true;
	if (from.side === 'shared') return to.side === 'shared';
	if (from.side === 'client') return to.side === 'client';
	if (from.side === 'server') return to.side === 'server';
	return false;
}
