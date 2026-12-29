<script lang="ts">
	/**
	 * Privacy policy. Written from what the code does (Dec 2026): src/lib/server/{auth,oauth,profile,location,
	 * guess-location,rate-limit,push,uploads,alerts,views}.ts and the browser map/search components. Update it with them.
	 */
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
</script>

<div class="acctscr legal-doc" data-testid="privacy">
	<TopBar title="Privacy" />
	<article class="pad">
		<h1>Privacy Policy</h1>
		<p class="mu sm">Last updated December 28, 2026</p>

		<p>
			PostUp (postup.now and the PostUp apps) is an independent project. This page says what we
			store, why, who else sees it, and how to remove it. Questions or requests go to <a
				href="mailto:privacy@postup.now">privacy@postup.now</a
			>.
		</p>

		<h2>The short version</h2>
		<ul>
			<li>Postups, profiles and projects are public. That is the point of the app.</li>
			<li>
				We use your location to show cafes and people near you. Your device's exact location is not
				shown to other people.
			</li>
			<li>We don't sell your data, we don't run ads, and we don't use analytics or ad trackers.</li>
			<li>You can delete your account from Settings.</li>
		</ul>

		<h2>What we store</h2>
		<h3>Your account</h3>
		<p>
			When you continue with Google we receive your name, email address and profile photo (the <code
				>openid</code
			>,
			<code>profile</code> and <code>email</code> scopes). With Apple we receive your name and email,
			which may be an Apple relay address. We store the name as your display name, the email, the photo's
			web address, and the provider's account id so you can sign in again. We don't receive or store your
			Google or Apple password.
		</p>
		<p>
			We create a username from your name, or from the part of your email before the @ when there is
			no name. Your username, display name, photo and bio are shown on your public profile. Your
			email is not shown to other people.
		</p>

		<h3>Postups</h3>
		<p>
			A postup records the cafe you picked (its name, Google place id and map coordinates), the
			neighborhood and city for that spot, what you're working on, your goals and note if you add
			them, the start time and length, whether people can join directly or must ask, and a photo if
			you add one. Postups are public along with your name and photo. For an ask-to-join postup,
			people you haven't approved see only the neighborhood and a point rounded to about 1.5 km, not
			the cafe.
		</p>

		<h3>Projects and activity</h3>
		<p>
			We store the projects you create, their descriptions, images and updates, and who follows
			whom. We also store join requests, chat messages within a postup, notifications, blocks,
			reports you file, and cafe reviews and tags. If you connect an AI agent to manage your
			projects, we store the agent's access token (hashed), its session id, and the changes it
			proposes until you accept or reject them.
		</p>

		<h3>Photos</h3>
		<p>
			Photos and videos you add to a postup, project or project update are stored in Cloudflare R2
			and shown publicly with it. Before a photo is used we remove its embedded metadata, including
			any GPS location, camera details and comments (we keep only which way up it goes). Files have
			random names that aren't linked to your account in the URL.
		</p>

		<h3>Notifications</h3>
		<p>
			If you allow notifications in the iOS or Android app, we store your device's push token so we
			can send them. You can choose which kinds you get in Settings.
		</p>

		<h3>Cookies and storage in your browser</h3>
		<ul>
			<li>
				<code>auth-session</code>: keeps you signed in. It lasts 30 days and renews while you use
				the app.
			</li>
			<li>
				<code>anonymous-session</code>: a random id for visitors who aren't signed in. It lasts a
				year. If you make a postup or project before signing in, it lets us move it to your account
				when you sign in.
			</li>
			<li>
				<code>user-location</code>: your precise latitude and longitude and the city name, saved
				only after you allow location. It lasts 90 days and is readable only by our server, not by
				scripts on the page.
			</li>
			<li>
				<code>oauth_state</code>, <code>oauth_verifier</code>, <code>oauth_next</code>: used during
				sign-in and expire after 10 minutes.
			</li>
			<li>
				Local storage keeps your chosen theme and which welcome tips you've dismissed. Session
				storage keeps a postup draft and a copy of the last screen so it loads faster. These stay on
				your device.
			</li>
		</ul>
		<p>We don't use advertising or analytics cookies.</p>
		<p>PostUp counts page views per page and per day, without cookies or any personal data.</p>

		<h2>Location</h2>
		<p>
			We ask your browser or phone for your location only when you allow it, to center the map, find
			cafes near you, and, on your device, check that you're near the cafe you post up from. When
			you allow it, the coordinates are sent to our server and kept in the <code>user-location</code
			> cookie described above. To show a neighborhood name, the server asks Mapbox to look up those coordinates.
			We keep that lookup result for nearby requests, keyed by coordinates rounded to about 100 m, not
			by person.
		</p>
		<p>
			Before you allow location, we use the approximate city our host, Vercel, derives from your IP
			address. If Vercel doesn't provide one, we show our launch area instead. We don't send your IP
			address to any other location service.
		</p>
		<p>
			We don't store a history of where you've been. The location stored with a postup is the
			cafe's, which you chose.
		</p>

		<h2>Other services we use</h2>
		<p>These services receive data so that PostUp works. Each has its own privacy policy.</p>
		<ul>
			<li>
				<b>Vercel</b> hosts postup.now. It handles every request, including your IP address, and keeps
				request logs.
			</li>
			<li><b>Neon</b> hosts our database, where everything above is stored.</li>
			<li>
				<b>Google</b>: Sign in with Google; Google Places, which our server queries for cafe
				details; Google Maps and Places in your browser for maps and cafe search; Google Fonts for
				the typefaces; and Firebase Cloud Messaging to deliver app notifications, which includes the
				notification text.
			</li>
			<li>
				<b>Apple</b>: Sign in with Apple, and Apple's push service for iOS notifications, through
				Firebase.
			</li>
			<li>
				<b>Mapbox</b>: our server sends it coordinates to get neighborhood names and nearby cafes.
			</li>
			<li>
				<b>Stadia Maps</b> serves the map images, built from OpenStreetMap data. Your browser requests
				them directly, so Stadia sees your IP address and the area of the map you're viewing.
			</li>
			<li><b>Cloudflare (cdnjs)</b> serves the map's pin images to your browser.</li>
			<li>
				<b>Cloudflare R2</b> stores the photos and videos you upload and serves them to everyone who
				views them.
			</li>
			<li>
				<b>ntfy</b> (ntfy.sh) delivers notices to PostUp's operator only. A notice says what kind of thing
				happened on the site (a signup, postup, project, update or report) and how many. It never includes
				names, usernames, anything you wrote, your email, your location or your IP address.
			</li>
		</ul>
		<p>
			When your browser loads something from one of these services, that service receives your IP
			address and browser details.
		</p>
		<p>
			Links to Google Maps or Apple Maps for directions open those services, and what you do there
			is under their policies.
		</p>

		<h2>What we don't do</h2>
		<ul>
			<li>We don't sell or rent personal information.</li>
			<li>We don't show ads, and we don't use advertising, analytics or tracking scripts.</li>
			<li>We don't post anything to your Google or Apple account.</li>
		</ul>

		<h2>Safety and abuse prevention</h2>
		<p>
			To limit spam and abuse, we count requests per IP address, and some actions per account, in
			our database. We review reports you file, and we may hide content or accounts that break the <a
				href={resolve('/terms')}>Terms</a
			>.
		</p>

		<h2>Keeping and deleting your data</h2>
		<p>
			We keep your data while your account exists. To delete your account, open Settings and tap
			Delete account. That immediately:
		</p>
		<ul>
			<li>ends any live postup and hides your projects;</li>
			<li>erases the text of your chat messages;</li>
			<li>
				deletes your join requests, notifications, follows, blocks, device tokens, linked sign-ins
				and sessions, and revokes any AI agent's access;
			</li>
			<li>
				removes your email, photo, bio and password, and replaces your name and username with
				"Deleted user".
			</li>
		</ul>
		<p>
			Some records stay so the app keeps working for other people: past postups, listed as "Deleted
			user", and cafe reviews, tags and reports you made. Your hidden projects and their updates
			also stay. To have any of these erased too, or to get a copy of your data, email <a
				href="mailto:privacy@postup.now">privacy@postup.now</a
			> from the address on your account. We'll respond within 30 days.
		</p>
		<p>
			Signed-out visitors can clear the <code>anonymous-session</code> and
			<code>user-location</code> cookies in their browser at any time.
		</p>

		<h2>Children</h2>
		<p>
			PostUp is not for children under 13, or under the minimum age where you live, and we don't
			knowingly collect their data.
		</p>

		<h2>Changes</h2>
		<p>
			If we change this policy, we'll update the date at the top. If the change is significant,
			we'll tell you in the app before it takes effect.
		</p>

		<h2>Contact</h2>
		<p>PostUp, <a href="mailto:privacy@postup.now">privacy@postup.now</a>.</p>

		<p class="mu sm"><a href={resolve('/terms')}>Terms of Service</a></p>
	</article>
</div>
