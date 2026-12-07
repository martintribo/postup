import postgres from 'postgres';

/**
 * Each run starts with empty rate limits. rate_bucket lives in postup_test and survives between
 * runs, so e2e/rate-limit.test.ts in one run made the next run within 10 minutes get 429 on
 * sign-in (verifier, 0559ca9). Only ever touches postup_test.
 */
export default async function globalSetup() {
	const url = process.env.DATABASE_URL || '';
	if (!url.endsWith('/postup_test')) throw new Error('e2e global setup refuses a database other than postup_test');
	const sql = postgres(url, { max: 1, onnotice() {} });
	try {
		await sql`delete from rate_bucket`;
	} catch (err) {
		const code = (err as { code?: string }).code;
		// A first run creates the database and its tables after this; nothing to clear yet.
		if (code !== '3D000' && code !== '42P01') throw err;
	} finally {
		await sql.end();
	}
}
