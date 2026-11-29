import { describe, expect, it } from 'vitest';
import { chooseHome } from './choose';

describe('chooseHome', () => {
	it('opens the map when someone is live', () => {
		expect(chooseHome(1, 0)).toBe('live');
		expect(chooseHome(2, 4)).toBe('live');
	});
	it('opens lately when nobody is live but this week has postups', () => {
		expect(chooseHome(0, 3)).toBe('lately');
	});
	it('opens the empty area when nothing recent is nearby', () => {
		expect(chooseHome(0, 0)).toBe('empty');
	});
});
