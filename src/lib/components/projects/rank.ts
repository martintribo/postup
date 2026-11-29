/**
 * Projects → Updates "Top" order. [M1052]
 *
 * What counts as interesting is not decided. This is a stand-in: recency,
 * plus engagement (followers and postups in the last week). One function so
 * the rule can change in one place.
 */
export type TopRow = { at: number; followers: number; week: number };

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** Fill from older updates when this week is thinner than this. */
const WEEK_FLOOR = 4;

export function topScore(row: TopRow, now = Date.now()): number {
	const ageHours = Math.max(0, (now - row.at) / 3_600_000);
	const recency = 1 / (1 + ageHours / 12);
	const engagement = Math.log1p(row.followers) + row.week * 0.35;
	return recency * 2 + engagement;
}

export function rankTop<T extends TopRow>(rows: T[], now = Date.now()): T[] {
	const scored = rows.map((row) => ({ row, score: topScore(row, now) }));
	scored.sort((a, b) => b.score - a.score || b.row.at - a.row.at);
	const week = scored.filter((s) => now - s.row.at <= WEEK_MS);
	const older = scored.filter((s) => now - s.row.at > WEEK_MS);
	const picked = week.length >= WEEK_FLOOR ? week : [...week, ...older];
	return picked.map((s) => s.row);
}
