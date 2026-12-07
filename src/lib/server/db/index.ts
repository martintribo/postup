import { drizzle as drizzleNeon } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePg } from 'drizzle-orm/postgres-js';
import { neon, neonConfig } from '@neondatabase/serverless';
import postgres from 'postgres';
import * as schema from './schema';
import { env } from '$env/dynamic/private';

if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

const url = env.DATABASE_URL;

/** neon-http talks to Neon’s HTTP API, not local Postgres TCP. */
function isNeonUrl(u: string) {
	return /neon\.tech|neon\.build/i.test(u) || /^https:/i.test(u);
}

/**
 * Tests only: DB_DRIVER=neon-http runs the hosted driver against local Postgres through the
 * local Neon HTTP proxy (scripts/verify/neon-http-proxy.sh), so e2e covers what Vercel runs.
 * The endpoint must be loopback; production never sets either variable.
 */
function localNeonEndpoint(): string | null {
	if (env.DB_DRIVER !== 'neon-http') return null;
	const endpoint = env.NEON_FETCH_ENDPOINT || '';
	if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/sql$/.test(endpoint)) {
		throw new Error('DB_DRIVER=neon-http needs NEON_FETCH_ENDPOINT=http://127.0.0.1:<port>/sql');
	}
	return endpoint;
}

const localEndpoint = localNeonEndpoint();
if (localEndpoint) neonConfig.fetchEndpoint = () => localEndpoint;

/** Which driver this process uses. Raw `db.execute` results differ between them; see ./rows.ts. */
export const dbDriver: 'neon-http' | 'postgres-js' = localEndpoint || isNeonUrl(url) ? 'neon-http' : 'postgres-js';

export const db =
	dbDriver === 'neon-http'
		? drizzleNeon(neon(url), { schema })
		: drizzlePg(postgres(url, { max: 4 }), { schema });
