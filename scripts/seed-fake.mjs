/**
 * Idempotent fake data for the hub Postgres. Refuses Neon.
 * Gives screen work a live Maya at Bean Theory, a project update with a pitch,
 * and the Visible Seed / HIDDEN-E2E projects the existing e2e tests look for.
 *
 *   DATABASE_URL=postgres://postup:postup@127.0.0.1:25018/postup npm run db:seed
 */
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('seed-fake: DATABASE_URL is required');
	process.exit(1);
}
if (/neon\.tech|neon\.build/i.test(url)) {
	console.error('seed-fake: refusing a Neon URL');
	process.exit(1);
}

const LAT = Number(process.env.PUBLIC_LAUNCH_AREA_LAT || 33.9765);
const LNG = Number(process.env.PUBLIC_LAUNCH_AREA_LNG || -118.4176);
const sql = postgres(url, { max: 1 });

async function user(id, username, displayName, bio) {
	const [row] = await sql`
		insert into "user" (id, username, display_name, bio, created_at)
		values (${id}, ${username}, ${displayName}, ${bio}, now())
		on conflict (username) do update
			set display_name = excluded.display_name, bio = excluded.bio
		returning id`;
	return row.id;
}

try {
	const maya = await user('seed-maya', 'maya', 'Maya Chen', 'Sketching games from cafes.');
	const sam = await user('seed-sam', 'sam', 'Sam Ortega', 'Ships small games with friends.');

	const [place] = await sql`
		insert into place (name, address, latitude, longitude, google_place_id, category, created_at, updated_at)
		values ('Bean Theory', 'Playa Vista, Los Angeles', ${LAT}, ${LNG}, 'seed-bean-theory', 'cafe', now(), now())
		on conflict (google_place_id) do update
			set name = excluded.name, latitude = excluded.latitude, longitude = excluded.longitude, updated_at = now()
		returning id`;

	async function project(owner, name, short, description, hidden) {
		const [existing] = await sql`select id from project where user_id = ${owner} and name = ${name} limit 1`;
		if (existing) {
			await sql`update project set short_description = ${short}, description = ${description}, hidden = ${hidden}, active = true, updated_at = now() where id = ${existing.id}`;
			return existing.id;
		}
		const [row] = await sql`
			insert into project (name, type, short_description, description, hidden, user_id, created_at, updated_at)
			values (${name}, 'game', ${short}, ${description}, ${hidden}, ${owner}, now(), now())
			returning id`;
		return row.id;
	}

	const corneria = await project(sam, 'Corneria II', 'A small space game.', 'New crop of levels, drawn at the cafe.', false);
	await project(sam, 'Visible Seed Project', 'Shown on the projects page.', 'A public project for the e2e suite.', false);
	await project(sam, 'HIDDEN-E2E-PROJECT', 'Hidden from public lists.', 'Must not appear on /projects.', true);

	const [status] = await sql`select id from project_status where project_id = ${corneria} and pitch = 'Corneria II playable' limit 1`;
	if (!status) {
		await sql`
			insert into project_status (project_id, pitch, title, body, occurred_at, created_at)
			values (${corneria}, 'Corneria II playable', 'Playable build', 'Page 12 inked. Come try the first loop.', now(), now())`;
	}

	const [live] = await sql`select id from post where session_id = 'seed-fake-live' limit 1`;
	if (live) {
		await sql`
			update post set
				status = 'live', user_id = ${maya}, place_id = ${place.id}, project_id = ${corneria},
				latitude = ${LAT}, longitude = ${LNG}, location = 'Bean Theory',
				activity = 'Sketching Corneria II', start_time = now(), ends_at = now() + interval '2 hours', hours = 3
			where id = ${live.id}`;
	} else {
		await sql`
			insert into post (
				name, activity, location, latitude, longitude, hours, place_id, user_id, project_id,
				status, join_mode, session_id, start_time, ends_at, created_at
			) values (
				'Maya Chen', 'Sketching Corneria II', 'Bean Theory', ${LAT}, ${LNG}, 3, ${place.id}, ${maya}, ${corneria},
				'live', 'open', 'seed-fake-live', now(), now() + interval '2 hours', now()
			)`;
	}

	console.log(`seed-fake: maya=${maya} sam=${sam} place=${place.id} project=${corneria} at ${LAT},${LNG}`);
} finally {
	await sql.end();
}
