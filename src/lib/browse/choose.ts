/** Which home screen to open. Recent activity is RECENT_DAYS / RECENT_MILES [M1050]. */
export function chooseHome(liveCount: number, latelyCount: number): 'live' | 'lately' | 'empty' {
	if (liveCount > 0) return 'live';
	if (latelyCount > 0) return 'lately';
	return 'empty';
}
