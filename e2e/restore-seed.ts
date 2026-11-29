import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

/** Put Maya's live seed post back on postup_test after a test that ended every live row. */
export async function restoreSeed(): Promise<void> {
	const url = process.env.DATABASE_URL || '';
	if (!url.endsWith('/postup_test')) {
		throw new Error('restoreSeed refuses to run unless DATABASE_URL ends with /postup_test');
	}
	const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
	await execFileAsync(process.execPath, ['scripts/seed-fake.mjs'], {
		cwd: root,
		env: process.env
	});
}
