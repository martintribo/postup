import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { SCREENS } from './screens';

it('lists every final-phase mockup screen once', () => {
	const dir = join(process.cwd(), 'design/mockups/model/screens');
	const ids = readdirSync(dir)
		.filter((name) => name.endsWith('.toml'))
		.map((name) => {
			const text = readFileSync(join(dir, name), 'utf8');
			const match = text.match(/^id = "([^"]+)"/m);
			if (!match) throw new Error(`${name} has no id`);
			return match[1];
		});
	expect(SCREENS.map((s) => s.id).sort()).toEqual([...ids].sort());
});
