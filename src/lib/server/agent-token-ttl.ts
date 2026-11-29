const HOUR_MS = 60 * 60 * 1000;

/** Default lifetime when the caller does not ask for a longer token. */
export const AGENT_TOKEN_HOUR_MS = HOUR_MS;

/**
 * One hour, unless `days` is set and this instance opted in with AGENT_TOKEN_MAX_DAYS.
 * The main app leaves that env unset, so a request for extra days is rejected.
 */
export function resolveAgentTokenTtl(
	requestedDays: unknown,
	maxDaysEnv: string | undefined,
	hosted = false
): { ok: true; ms: number } | { ok: false; error: string } {
	// A hosted runtime ignores AGENT_TOKEN_MAX_DAYS. Prod cannot mint a multi-day token.
	if (hosted) maxDaysEnv = undefined;
	if (requestedDays == null || requestedDays === '') return { ok: true, ms: HOUR_MS };
	const days = typeof requestedDays === 'number' ? requestedDays : Number(requestedDays);
	if (!Number.isInteger(days) || days < 1) {
		return { ok: false, error: 'days must be a whole number of at least 1' };
	}
	const max = maxDaysEnv == null || maxDaysEnv.trim() === '' ? NaN : Number(maxDaysEnv);
	if (!Number.isInteger(max) || max < 1) {
		return { ok: false, error: 'This instance only mints 1-hour tokens' };
	}
	if (days > max) return { ok: false, error: `days cannot exceed ${max}` };
	return { ok: true, ms: days * 24 * HOUR_MS };
}
