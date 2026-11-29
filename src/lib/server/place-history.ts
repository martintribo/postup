import { sql, type SQL } from 'drizzle-orm';
import { place } from '$lib/server/db/schema';

/**
 * A cafe is listable once someone posted there.
 * Ended and cancelled count. A catalog row with no postup does not.
 */
export function hadPostup(placeId: SQL = place.id): SQL {
	return sql`exists (select 1 from post hp where hp.place_id = ${placeId} and hp.status in ('live', 'ended', 'cancelled'))`;
}
