/** "Here", "0.4 mi", or "12 mi". */
export function milesLabel(n: number): string {
	if (n < 0.1) return 'Here';
	return `${n < 10 ? n.toFixed(1) : Math.round(n)} mi`;
}
