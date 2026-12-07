<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { SvelteDate } from 'svelte/reactivity';
	import { env } from '$env/dynamic/public';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import Seg from '$lib/components/ui/Seg.svelte';
	import PhotoPick from '$lib/components/ui/PhotoPick.svelte';
	import GooglePlaceSearch from '$lib/components/GooglePlaceSearch.svelte';
	import { config } from '$lib/config';
	import { clock } from '$lib/time';
	import { askSignIn } from '$lib/signin.svelte';
	import {
		ApiError,
		createPostup,
		getCafe,
		getHostContext,
		getPostup,
		listNearbyPlaces,
		patchPostup,
		searchPlaces,
		uploadPostupPhoto
	} from '$lib/api/client';
	import type { HostContext, NearbyPlace } from '$lib/contracts';
	import { openPosted } from '$lib/components/post-host/nav';

	/**
	 * Post, edit, already-posted, and too-far (mockups #post, #post-edit, #post-already, #post-far).
	 * The poster picks the cafe. The nearest one is filled in only when that cafe has had a postup.
	 * A place more than a mile from that location is #post-far. One mile is a stand-in: the model says
	 * "about 2 mi" is too far and does not name the cutoff. Denied location blocks posting. [M1039]
	 */
	const FAR_MILES = 1;
	const KEY = 'pu.postdraft';

	type Spot = { placeId: number | null; name: string; latitude: number; longitude: number; googlePlaceId?: string; note: string };
	type Cafe = NearbyPlace & { mi: number };
	type Here = { latitude: number; longitude: number };

	const user = $derived(page.data.user);
	const editId = $derived(Number(page.url.searchParams.get('edit')) || 0);
	const placeParam = $derived(Number(page.url.searchParams.get('place')) || 0);
	const projectParam = $derived(Number(page.url.searchParams.get('project')) || 0);
	const hasGoogle = !!env.PUBLIC_GOOGLE_MAPS_BROWSER_KEY;

	const untilAt = new SvelteDate(Date.now() + 3.5 * 3600e3);
	untilAt.setMinutes(0, 0, 0);
	if (untilAt.getTime() < Date.now() + 3.5 * 3600e3) untilAt.setHours(untilAt.getHours() + 1);

	let screen = $state<'form' | 'already' | 'far'>('form');
	let spot = $state<Spot | null>(null);
	let picked = $state(false);
	let activity = $state('');
	let projectId = $state<number | null>(null);
	let until = $state('2h');
	let join = $state<'open' | 'ask'>(config.defaultJoinMode);
	let picking = $state(false);
	let q = $state('');
	let busy = $state(false);
	let loading = $state(true);
	let err = $state('');
	let here = $state<Here | null>(null);
	let cafes = $state<Cafe[]>([]);
	let host = $state<HostContext>({ live: null, projects: [] });
	let farMiles = $state<number | null>(null);
	let farName = $state('');

	function focusSearch(node: HTMLInputElement) {
		node.focus();
	}

	// Our own cafe search, so the sheet works with no Google key or a widget that fails to load.
	// Nearby shows only cafes that have had a postup (M1055); typed search covers every cafe we have.
	let found = $state<Cafe[]>([]);
	let searching = $state(false);
	const term = $derived(q.trim());
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	let searchSeq = 0;
	/** Runs on each keystroke in the sheet's search box (debounced). Only the latest answer lands. */
	function scheduleSearch() {
		clearTimeout(searchTimer);
		const seq = ++searchSeq;
		const typed = q.trim();
		found = [];
		searching = typed.length >= 2;
		if (!searching) return;
		searchTimer = setTimeout(async () => {
			const origin = here ?? { latitude: config.launchArea.latitude, longitude: config.launchArea.longitude };
			let next: Cafe[] = [];
			try {
				const { places } = await searchPlaces(typed, here);
				next = places.map((p) => ({ ...p, mi: milesBetween(origin, p) }));
			} catch {
				/* the empty message covers it */
			}
			if (seq !== searchSeq) return;
			found = next;
			searching = false;
		}, 250);
	}
	const list = $derived.by(() => {
		if (!term) return cafes;
		const local = cafes.filter((p) => p.name.toLowerCase().includes(term.toLowerCase()));
		const seen = new Set(local.map((p) => p.id));
		return [...local, ...found.filter((p) => !seen.has(p.id))].sort((a, b) => a.mi - b.mi);
	});
	const editing = $derived(editId > 0);

	function milesBetween(a: Here, b: Here): number {
		const R = 3959;
		const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
		const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
		const la1 = (a.latitude * Math.PI) / 180;
		const la2 = (b.latitude * Math.PI) / 180;
		const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
		return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
	}
	function miLabel(mi: number): string {
		return mi < 0.1 ? 'Here' : `${mi.toFixed(1)} mi`;
	}
	function spotFrom(c: Cafe, nearest: boolean): Spot {
		return {
			placeId: c.id,
			name: c.name,
			latitude: c.latitude,
			longitude: c.longitude,
			googlePlaceId: c.googlePlaceId ?? undefined,
			note: nearest ? `Nearest · ${miLabel(c.mi)}` : miLabel(c.mi)
		};
	}
	function locate(): Promise<Here> {
		return new Promise((resolve, reject) => {
			if (!navigator.geolocation) {
				reject(new Error('no geo'));
				return;
			}
			navigator.geolocation.getCurrentPosition(
				(pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
				reject,
				{ enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 }
			);
		});
	}
	function saveDraft() {
		if (editing) return;
		sessionStorage.setItem(KEY, JSON.stringify({ spot, activity, projectId, until, join }));
	}
	function restoreDraft() {
		try {
			const d = JSON.parse(sessionStorage.getItem(KEY) || 'null') as Partial<{
				spot: Spot;
				activity: string;
				projectId: number | null;
				until: string;
				join: 'open' | 'ask';
			}> | null;
			if (!d) return;
			if (d.spot) {
				spot = d.spot;
				picked = true;
			}
			if (typeof d.activity === 'string') activity = d.activity;
			if (d.projectId !== undefined) projectId = d.projectId;
			if (typeof d.until === 'string') until = d.until;
			if (d.join === 'open' || d.join === 'ask') join = d.join;
		} catch {
			/* no draft */
		}
	}
	function choose(s: Spot) {
		spot = s;
		picked = true;
		picking = false;
		q = '';
		scheduleSearch();
		screen = 'form';
	}

	onMount(() => {
		let gone = false;
		(async () => {
			if (editId) {
				try {
					const { postup } = await getPostup(editId);
					if (gone) return;
					if (user && postup.userId && postup.userId !== user.id) {
						await goto(resolve('/postups/[id]', { id: String(editId) }));
						return;
					}
					if (postup.state !== 'live') err = 'This postup has ended';
					activity = postup.activity;
					join = postup.joinMode === 'ask' ? 'ask' : 'open';
					projectId = postup.projectId;
					until = '';
					if (postup.latitude != null && postup.longitude != null) {
						spot = {
							placeId: postup.placeId,
							name: postup.placeName || postup.location,
							latitude: postup.latitude,
							longitude: postup.longitude,
							note: ''
						};
						picked = true;
					}
				} catch (e) {
					err = e instanceof ApiError ? e.message : 'Could not load this postup';
				}
			} else {
				restoreDraft();
				if (projectParam) projectId = projectParam;
			}
			try {
				here = await locate();
			} catch {
				here = null;
			}
			if (gone) return;
			const origin = here ?? { latitude: config.launchArea.latitude, longitude: config.launchArea.longitude };
			try {
				const { places } = await listNearbyPlaces(origin.latitude, origin.longitude);
				if (gone) return;
				cafes = places
					.map((p) => ({ ...p, mi: milesBetween(origin, p) }))
					.sort((a, b) => a.mi - b.mi);
			} catch {
				cafes = [];
			}
			if (!editId && !picked) {
				const wanted = placeParam ? cafes.find((c) => c.id === placeParam) : here ? cafes[0] : undefined;
				if (wanted) {
					spot = spotFrom(wanted, !placeParam);
					if (placeParam) picked = true;
				} else if (placeParam) {
					try {
						const cafe = await getCafe(placeParam);
						if (!gone) {
							spot = {
								placeId: cafe.place.id,
								name: cafe.place.name,
								latitude: cafe.place.latitude,
								longitude: cafe.place.longitude,
								googlePlaceId: cafe.place.googlePlaceId ?? undefined,
								note: ''
							};
							picked = true;
						}
					} catch {
						/* a missing place stays empty so search can take over */
					}
				} else if (here) {
					picking = true;
				}
			}
			if (user) {
				try {
					host = await getHostContext();
				} catch {
					/* the form still works; create reports already-live */
				}
			}
			loading = false;
		})();
		return () => {
			gone = true;
		};
	});

	async function saveEdit(photo: File | null) {
		if (!activity.trim()) {
			err = 'Say what you are working on';
			return;
		}
		busy = true;
		const body: { action: 'edit'; activity: string; joinMode: 'open' | 'ask'; projectId: number | null; placeId?: number; untilHours?: number } = {
			action: 'edit',
			activity: activity.trim(),
			joinMode: join,
			projectId
		};
		if (until === '1h' || until === '2h' || until === '3h') body.untilHours = Number(until[0]);
		else if (until === 'at') body.untilHours = Math.min(4, Math.max(1, Math.round((untilAt.getTime() - Date.now()) / 3600e3)));
		if (spot?.placeId) body.placeId = spot.placeId;
		try {
			await patchPostup(editId, body);
			if (photo) await uploadPostupPhoto(editId, photo);
			await goto(resolve('/postups/[id]', { id: String(editId) }));
		} catch (e) {
			err = e instanceof ApiError ? e.message : 'Not saved';
			busy = false;
		}
	}

	async function submit(form: HTMLFormElement) {
		err = '';
		const file = form.querySelector<HTMLInputElement>('input[name=photo]')?.files?.[0] ?? null;
		const photo = file && file.size ? file : null;
		saveDraft();
		if (!user) {
			const next = '/post' + page.url.search;
			askSignIn({ title: 'Almost there', sub: 'Sign in and your postup goes live.', next });
			return;
		}
		if (editing) {
			await saveEdit(photo);
			return;
		}
		if (!spot) {
			err = 'Pick where you are';
			return;
		}
		if (!activity.trim() && !projectId) {
			err = 'Say what you are working on';
			return;
		}
		if (host.live) {
			screen = 'already';
			return;
		}
		let loc = here;
		try {
			loc = await locate();
			here = loc;
		} catch {
			loc = null;
		}
		if (!loc) {
			screen = 'far';
			farMiles = null;
			farName = spot.name;
			return;
		}
		const mi = milesBetween(loc, spot);
		if (mi > FAR_MILES) {
			screen = 'far';
			farMiles = mi;
			farName = spot.name;
			return;
		}
		busy = true;
		try {
			const { postup } = await createPostup({
				activity: activity.trim(),
				projectId,
				joinMode: join,
				until,
				untilAt: until === 'at' ? untilAt.toISOString() : undefined,
				placeId: spot.placeId,
				placeName: spot.name,
				latitude: spot.latitude,
				longitude: spot.longitude,
				googlePlaceId: spot.googlePlaceId,
				photo
			});
			sessionStorage.removeItem(KEY);
			await openPosted(postup.id);
		} catch (e) {
			if (e instanceof ApiError && e.code === 'already-live' && e.live) {
				host = { ...host, live: e.live };
				screen = 'already';
			} else {
				err = e instanceof ApiError ? e.message : 'Could not post up';
			}
			busy = false;
		}
	}
</script>

<svelte:head><title>{editing ? 'Edit postup' : 'Post up'} · PostUp</title></svelte:head>

{#if screen === 'already' && host.live}
	<div class="formscr" data-testid="post-already">
		<TopBar title="Post up" href={resolve('/')} />
		<div class="pad done">
			<div class="okc"><Icon name="check" size={30} /></div>
			<h1>You're already posted up</h1>
			<p class="mu">{host.live.placeName} · till {clock(host.live.endsAt)}</p>
			<p class="mu sm">One live postup per account. End it before you post up somewhere else.</p>
			<a class="btn" href={resolve('/postups/[id]', { id: String(host.live.id) })} data-testid="view-postup">View your postup</a>
			<div class="lnks"><a class="lnk" href={resolve('/')}>Back to map</a></div>
		</div>
	</div>
{:else if editing && loading}
	<div class="formscr" data-testid="post-form">
		<TopBar title="Edit postup" href={resolve('/postups/[id]', { id: String(editId) })} />
		<div class="pad"><p class="mu">Loading…</p></div>
	</div>
{:else if screen === 'far'}
	<div class="formscr" data-testid="post-far">
		<TopBar title="Post up" />
		<div class="pad done">
			<div class="okc"><Icon name="nav" size={30} /></div>
			<h1>You're too far away</h1>
			<p class="mu">
				{#if farMiles == null}
					We need your location to post up, and the browser didn't share it. You can only post up at a place you're at right now.
				{:else}
					{farName} looks about {farMiles < 10 ? farMiles.toFixed(1) : Math.round(farMiles)} mi from where you are. You can only post up at a place you're at right now.
				{/if}
			</p>
			<button class="btn" type="button" data-testid="pick-nearby" onclick={() => { screen = 'form'; picking = true; }}>Pick a cafe near you</button>
			<div class="lnks"><a class="lnk" href={resolve('/')}>Back to map</a></div>
		</div>
	</div>
{:else}
	<form class="formscr scr-post" data-testid="post-form" onsubmit={(e) => { e.preventDefault(); submit(e.currentTarget); }}>
		<TopBar title={editing ? 'Edit postup' : 'Post up'} href={editing ? resolve('/postups/[id]', { id: String(editId) }) : null} />
		<div class="pad form">
			<label for="where-field">Where</label>
			<button type="button" class="field" id="where-field" onclick={() => (picking = true)} data-testid="where-field">
				<span class="ci sm"><Icon name="coffee" size={16} /></span>
				<div class="lm">
					{#if spot}<b>{spot.name}</b><span class="mu xs">{spot.note}</span>{:else}<b>{loading ? 'Finding cafes…' : 'Pick a cafe'}</b><span class="mu xs">{loading ? '' : 'Search or choose one nearby'}</span>{/if}
				</div>
				<span class="lnk sm">{spot ? 'Change' : 'Choose'}</span>
			</button>

			<label for="wo">Working on</label>
			<input id="wo" class="in" name="activity" bind:value={activity} maxlength="140" placeholder="Level editor for the mod" />
			<div class="chips">
				{#each host.projects as p (p.id)}
					<button type="button" class="chip" class:on={projectId === p.id} onclick={() => (projectId = p.id)}>{p.name}</button>
				{/each}
				<a
					class="chip ad"
					href={user ? resolve('/projects/new') : resolve('/login')}
					onclick={(e) => {
						saveDraft();
						if (!user) return;
						e.preventDefault();
						location.assign(`${resolve('/projects/new')}?back=post`);
					}}><Icon name="plus" size={14} /> Project</a>
				<button type="button" class="chip" class:on={projectId === null} onclick={() => (projectId = null)}>None</button>
			</div>

			<p class="sh">Until</p>
			<Seg
				name="until"
				bind:value={until}
				testid="until"
				options={[
					{ v: '1h', label: '1h' },
					{ v: '2h', label: '2h' },
					{ v: '3h', label: '3h' },
					{ v: 'at', label: clock(untilAt) }
				]}
			/>
			<p class="sh">Who can join</p>
			<Seg name="join" bind:value={join} options={[{ v: 'open', label: 'Anyone can join' }, { v: 'ask', label: 'Ask to join' }]} />
			<p class="mu xs">{join === 'ask' ? "People ask first. Your cafe stays hidden until you say yes." : "You'll get an alert whenever someone joins."}</p>
			<PhotoPick name="photo" hint="optional" />
			{#if err}<p class="err" role="alert">{err}</p>{/if}
		</div>
		<div class="cta">
			<button class="btn" disabled={busy || (!editing && !spot)} data-testid="post-submit">
				{editing ? (busy ? 'Saving…' : 'Save') : busy ? 'Posting…' : 'Post up'}
				{#if !user}<Icon name="lock" size={14} class="lk" />{/if}
			</button>
		</div>
	</form>
{/if}

{#if picking}
	<div class="dim" onclick={() => (picking = false)} role="presentation"></div>
	<div class="bs tall" role="dialog" aria-modal="true" aria-label="Where are you?" data-testid="where-sheet">
		<span class="grab"></span>
		<h2>Where are you?</h2>
		{#if hasGoogle}
			<GooglePlaceSearch
				near={here ?? undefined}
				onSelect={(g) => choose({ placeId: null, name: g.name, latitude: g.latitude, longitude: g.longitude, googlePlaceId: g.googlePlaceId, note: g.address ?? '' })}
			/>
		{/if}
		<label class="srch"><input class="in" placeholder="Search cafes" bind:value={q} oninput={scheduleSearch} {@attach focusSearch} data-testid="where-search-input" /></label>
		<p class="sh">{term ? 'Cafes' : 'Nearby'}</p>
		{#each list as p (p.id)}
			<button type="button" class="lrow wr" onclick={() => choose(spotFrom(p, false))}>
				<span class="ci sm"><Icon name="coffee" size={16} /></span>
				<div class="lm"><b>{p.name}</b><span class="l2">{miLabel(p.mi)}{p.address ? ` · ${p.address}` : ''}</span></div>
			</button>
		{:else}
			<p class="mu sm" data-testid="where-empty" aria-live="polite">
				{#if !term}
					No cafes with a postup near you yet. Type the cafe's name above to find it.
				{:else if term.length < 2}
					Keep typing the cafe's name.
				{:else if searching}
					Searching…
				{:else}
					No cafe called “{term}” in PostUp yet. Try another spelling, or the street it's on.
				{/if}
			</p>
		{/each}
	</div>
{/if}
