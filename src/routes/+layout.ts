import { getSession } from '$lib/api/client';
import type { LayoutLoad } from './$types';

/** Session for every screen, from `GET /api/session`. Works in SSR and in the static shell. */
export const load: LayoutLoad = async ({ fetch }) => getSession(fetch);
