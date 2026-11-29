import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

/** Posted confirmation is the postup page with `?posted=1` (mockup #posted). */
export function openPosted(id: number) {
	const path = resolve('/postups/[id]', { id: String(id) });
	return goto(`${path}?posted=1`);
}
