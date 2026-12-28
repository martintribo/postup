import { json } from '@sveltejs/kit';
import { timingSafeEqual } from 'node:crypto';
import { env } from '$env/dynamic/private';
import type { RequestHandler } from './$types';

/** Vercel cron sends `Authorization: Bearer $CRON_SECRET`. No secret configured means no access. */
function authorized(header: string | null): boolean {
	const secret = env.CRON_SECRET ?? '';
	if (!secret) return false;
	const want = Buffer.from(`Bearer ${secret}`);
	const got = Buffer.from(header ?? '');
	return got.length === want.length && timingSafeEqual(got, want);
}

/** Once a day (vercel.json): counts for the last 24 hours, pushed to the operator's ntfy topic. */
export const GET: RequestHandler = async ({ request }) => {
	if (!authorized(request.headers.get('authorization')))
		return json({ error: 'Unauthorized' }, { status: 401 });
	const { sendDailySummary } = await import('$lib/server/alerts');
	return json(await sendDailySummary());
};
