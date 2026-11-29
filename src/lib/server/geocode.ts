export interface ReverseGeocodeResult {
	neighborhood?: string;
	locality?: string;
	district?: string;
}

type GeocodeFeature = {
	properties?: { feature_type?: string; name?: string; context?: unknown };
	context?: unknown;
};

/** Mapbox v5 returns context as an array. v6 returns an object keyed by type. */
export function readReverseGeocode(data: { features?: GeocodeFeature[] } | null | undefined): ReverseGeocodeResult {
	const result: ReverseGeocodeResult = {};
	const take = (kind: keyof ReverseGeocodeResult, value: unknown) => {
		if (!result[kind] && typeof value === 'string' && value.trim()) result[kind] = value;
	};
	for (const feature of data?.features || []) {
		const props = feature.properties || {};
		if (props.feature_type === 'neighborhood') take('neighborhood', props.name);
		else if (props.feature_type === 'locality' || props.feature_type === 'place') take('locality', props.name);
		else if (props.feature_type === 'district') take('district', props.name);

		const ctx = props.context ?? feature.context;
		if (Array.isArray(ctx)) {
			for (const item of ctx) {
				const id = String(item?.id || '');
				const text = item?.text || item?.name;
				if (id.startsWith('neighborhood.')) take('neighborhood', text);
				else if (id.startsWith('locality.') || id.startsWith('place.')) take('locality', text);
				else if (id.startsWith('district.')) take('district', text);
			}
		} else if (ctx && typeof ctx === 'object') {
			const c = ctx as Record<string, { name?: string } | undefined>;
			take('neighborhood', c.neighborhood?.name);
			take('locality', c.locality?.name || c.place?.name);
			take('district', c.district?.name);
		}
	}
	return result;
}
