import { describe, expect, it } from 'vitest';
import { PITCH_MAX, cleanPitch } from './index';

describe('cleanPitch', () => {
	it('trims a short line', () => {
		expect(cleanPitch('  Corneria II playable  ')).toEqual({ ok: true, pitch: 'Corneria II playable' });
	});

	it('rejects empty and over-long pitches', () => {
		expect(cleanPitch('   ').ok).toBe(false);
		expect(cleanPitch('x'.repeat(PITCH_MAX + 1)).ok).toBe(false);
		expect(cleanPitch('x'.repeat(PITCH_MAX)).ok).toBe(true);
	});
});
