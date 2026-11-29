import { json } from '@sveltejs/kit';
import { hasSsoAccount } from '$lib/server/oauth';

/** Posting, chat, uploads, and agent tokens need a Google, Apple, or hub-mock account. */
export async function requireSso(userId: string | null | undefined): Promise<Response | null> {
	if (!userId) return json({ error: 'Sign in first' }, { status: 401 });
	if (!(await hasSsoAccount(userId))) return json({ error: 'Sign in with Google or Apple' }, { status: 403 });
	return null;
}
