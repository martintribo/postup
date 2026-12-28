/**
 * Work that must never slow or fail the request that triggered it (alerts, view counts).
 * On Vercel it goes to the request's waitUntil, which keeps the function alive after the
 * response; elsewhere it is fire and forget. Errors are logged without URLs and dropped.
 */

type WaitUntil = (p: Promise<unknown>) => void;

/** Vercel's per-request context (what @vercel/functions' waitUntil reads). Absent locally. */
function platformWaitUntil(): WaitUntil | null {
	try {
		const store = (
			globalThis as Record<
				symbol,
				{ get?: () => { waitUntil?: WaitUntil } | undefined } | undefined
			>
		)[Symbol.for('@vercel/request-context')];
		const ctx = store?.get?.();
		return typeof ctx?.waitUntil === 'function' ? ctx.waitUntil.bind(ctx) : null;
	} catch {
		return null;
	}
}

/** Error text without URLs, so a secret in a request URL never reaches the logs. */
export function quietError(err: unknown): string {
	const text = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
	return text.replace(/(https?|postgres(ql)?):\/\/\S+/gi, '<url>').slice(0, 200);
}

export function background(label: string, work: () => Promise<unknown>): void {
	const run = Promise.resolve()
		.then(work)
		.catch((err) => console.error(`${label}: failed`, quietError(err)));
	platformWaitUntil()?.(run);
}
