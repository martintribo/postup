import { env as publicEnv } from '$env/dynamic/public';
import { env as privateEnv } from '$env/dynamic/private';
import { passwordAllowed } from '$lib/server/deploy-guard';

/** Password login and signup. Off on production unless PUBLIC_FF_PASSWORD is exactly "1". */
export function passwordAuthEnabled(): boolean {
	return passwordAllowed({ vercelEnv: privateEnv.VERCEL_ENV, flag: publicEnv.PUBLIC_FF_PASSWORD });
}
