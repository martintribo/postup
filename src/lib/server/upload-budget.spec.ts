import { describe, expect, it } from 'vitest';
import { uploadLimits } from './upload-budget-rules';

describe('uploadLimits', () => {
	it('defaults: 50 a day per user, 200 for admins, 1000 uploads and 5 GB a day site-wide', () => {
		expect(uploadLimits({}, false)).toEqual({ perUser: 50, dailyMax: 1000, dailyMb: 5120 });
		expect(uploadLimits({}, true).perUser).toBe(200);
	});
	it('reads overrides from env and ignores junk', () => {
		expect(
			uploadLimits(
				{
					UPLOAD_USER_DAILY: '10',
					UPLOAD_ADMIN_DAILY: '30',
					UPLOAD_DAILY_MAX: '99',
					UPLOAD_DAILY_MB: '7'
				},
				true
			)
		).toEqual({ perUser: 30, dailyMax: 99, dailyMb: 7 });
		expect(uploadLimits({ UPLOAD_USER_DAILY: 'lots', UPLOAD_DAILY_MAX: '-1' }, false)).toEqual({
			perUser: 50,
			dailyMax: 1000,
			dailyMb: 5120
		});
	});
});
