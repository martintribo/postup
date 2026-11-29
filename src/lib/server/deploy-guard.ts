/** Pure rules for what a deployed environment may do. Callers pass env values in. */

export function mockAllowed(input: { oauthMock?: string; vercel?: string; vercelEnv?: string }): boolean {
	return input.oauthMock === '1' && !input.vercel && !input.vercelEnv;
}

/** Production is off unless PUBLIC_FF_PASSWORD is exactly "1". Anywhere else, unset means on. */
export function passwordAllowed(input: { vercelEnv?: string; flag?: string }): boolean {
	if (input.vercelEnv === 'production') return input.flag === '1';
	if (input.flag === undefined || input.flag === '') return true;
	return !(input.flag === '0' || input.flag === 'false' || input.flag === 'off');
}

/** Hub fixture. A copied ADMIN_USERNAMES must not grant this name on Vercel. */
export function adminNames(raw: string | undefined, hosted: boolean): string[] {
	const names = (raw || '')
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
	if (!hosted) return names;
	return names.filter((name) => name !== 'adminmock');
}

/**
 * One hour, unless the caller asks for days and this process opted in.
 * A hosted runtime (VERCEL or VERCEL_ENV set) never opts in, so AGENT_TOKEN_MAX_DAYS cannot lengthen tokens there.
 */
export function agentTokenTtlAllowed(maxDaysEnv: string | undefined, hosted: boolean): string | undefined {
	if (hosted) return undefined;
	return maxDaysEnv;
}
