/** "4pm", "3:45pm" in the viewer's zone. */
export function clock(d: Date | string): string {
	const x = typeof d === 'string' ? new Date(d) : d;
	return x
		.toLocaleTimeString('en-US', {
			hour: 'numeric',
			minute: x.getMinutes() ? '2-digit' : undefined
		})
		.replace(' ', '')
		.toLowerCase();
}

/** Add a number of hours to a start time. */
export function computeEndsAt(start: Date, hours: number): Date {
	return new Date(start.getTime() + hours * 3600_000);
}

/** Prefer a stored end time; otherwise start plus hours. */
export function postupEndsAt(endsAt: Date | null | undefined, start: Date, hours: number): Date {
	return endsAt ?? computeEndsAt(start, hours);
}

/** "30m ago", "3h ago", "earlier today", "yesterday", "4 days ago". */
export function relTime(iso: string, now = Date.now()): string {
	const m = Math.round((now - new Date(iso).getTime()) / 60000);
	if (m < 60) return `${Math.max(m, 1)}m ago`;
	const h = Math.round(m / 60);
	if (h < 24) return h < 6 ? `${h}h ago` : 'earlier today';
	const d = Math.round(h / 24);
	return d === 1 ? 'yesterday' : `${d} days ago`;
}
