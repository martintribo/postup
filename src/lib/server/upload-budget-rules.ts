/**
 * Upload limits (docs/update-media.md). Per user per UTC day, and site-wide per UTC day by count
 * and by declared megabytes, so many accounts together can't flood storage. All env-configurable.
 */
export type UploadLimits = { perUser: number; dailyMax: number; dailyMb: number };

const num = (v: string | undefined, d: number) => {
	const n = Number(v);
	return Number.isInteger(n) && n > 0 ? n : d;
};

export function uploadLimits(
	env: Record<string, string | undefined>,
	isAdmin: boolean
): UploadLimits {
	return {
		perUser: isAdmin ? num(env.UPLOAD_ADMIN_DAILY, 200) : num(env.UPLOAD_USER_DAILY, 50),
		dailyMax: num(env.UPLOAD_DAILY_MAX, 1000),
		dailyMb: num(env.UPLOAD_DAILY_MB, 5120)
	};
}
