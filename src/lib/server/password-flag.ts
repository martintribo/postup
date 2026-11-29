import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';

/**
 * Password signup and login.
 * Hubs and local dev: unset means on, and 0/false/off turns it off.
 * Vercel production fails closed: off unless PUBLIC_FF_PASSWORD=1.
 */
export function passwordAuthEnabled(): boolean {
	const v = publicEnv.PUBLIC_FF_PASSWORD;
	if (privateEnv.VERCEL_ENV === 'production') return v === '1';
	if (v === undefined || v === '') return true;
	return !(v === '0' || v === 'false' || v === 'off');
}
