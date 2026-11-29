import { describe, expect, it } from 'vitest';
import { readReverseGeocode } from './geocode';

describe('readReverseGeocode', () => {
	it('reads a Mapbox v6 context object', () => {
		const result = readReverseGeocode({
			features: [
				{
					properties: {
						feature_type: 'neighborhood',
						name: 'Echo Park',
						context: {
							neighborhood: { name: 'Echo Park' },
							locality: { name: 'Central Los Angeles' },
							place: { name: 'Los Angeles' },
							district: { name: 'Los Angeles County' }
						}
					}
				}
			]
		});
		expect(result).toEqual({
			neighborhood: 'Echo Park',
			locality: 'Central Los Angeles',
			district: 'Los Angeles County'
		});
	});

	it('reads a Mapbox v5 context array', () => {
		const result = readReverseGeocode({
			features: [
				{
					properties: {
						context: [
							{ id: 'neighborhood.1', text: 'Echo Park' },
							{ id: 'locality.1', text: 'Los Angeles' },
							{ id: 'district.1', text: 'Los Angeles County' }
						]
					}
				}
			]
		});
		expect(result).toMatchObject({ neighborhood: 'Echo Park', locality: 'Los Angeles', district: 'Los Angeles County' });
	});
});
