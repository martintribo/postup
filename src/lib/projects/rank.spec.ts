import { describe, expect, it } from 'vitest';
import { rankTop, topScore, type TopRow } from './rank';

const now = Date.parse('2026-11-28T12:00:00Z');

function row(hoursAgo: number, followers = 0, week = 0): TopRow & { id: number } {
	return { id: hoursAgo, at: now - hoursAgo * 3_600_000, followers, week };
}

describe('rankTop', () => {
	it('ranks a fresh update above an older one with the same engagement', () => {
		const [first] = rankTop([row(48), row(1)], now);
		expect(first.id).toBe(1);
	});

	it('lets followers lift an older update over a quiet fresh one', () => {
		const quiet = row(2, 0, 0);
		const loved = row(30, 20, 2);
		expect(topScore(loved, now)).toBeGreaterThan(topScore(quiet, now));
		expect(rankTop([quiet, loved], now)[0].id).toBe(30);
	});

	it('keeps this week when there are enough updates, and fills from older when the week is thin', () => {
		const week = [row(2), row(10), row(20), row(30)];
		const older = row(24 * 10);
		expect(rankTop([...week, older], now).some((r) => r.id === older.id)).toBe(false);
		expect(rankTop([row(3), older], now).map((r) => r.id)).toEqual([3, older.id]);
	});
});
