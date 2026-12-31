<script lang="ts">
	/** Home (mockup #home, #empty-area, #quiet, #home-overlay-alt). One URL. */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import Map from '$lib/components/Map.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import Av from '$lib/components/ui/Av.svelte';
	import Welcome from '$lib/components/ui/Welcome.svelte';
	import UpdateRow from '$lib/components/ui/UpdateRow.svelte';
	import HomeProjects from '$lib/components/feed/HomeProjects.svelte';
	import { setLocation } from '$lib/api/client';
	import { chooseHome } from '$lib/browse/choose';
	import type { Post } from '$lib/server/db/schema';

	let { data } = $props();
	let mounted = $state(false);
	let locating = $state(false);
	const home = $derived(data.home);
	const kind = $derived(home ? chooseHome(home.live.length, home.lately.length) : 'empty');
	const view = $derived(page.url.searchParams.get('view'));
	const area = $derived(home ? home.location.city || home.areaName : '');
	const newest = $derived(home?.live[0] ?? null);
	const me = $derived(page.data.user ?? null);

	let picked = $state<'live' | 'building' | null>(null);
	const mode = $derived.by((): 'live' | 'building' => {
		if (picked) return picked;
		const q = page.url.searchParams.get('mode');
		if (q === 'live' || q === 'building') return q;
		if (home?.myLive || kind === 'live') return 'live';
		return 'building';
	});
	const ownPin = $derived(home?.myLive ? (home.pins.find((pin) => pin.id === home.myLive?.id) ?? null) : null);
	const mapCenter = $derived.by(() => {
		if (!home) return { latitude: 0, longitude: 0, city: undefined as string | undefined, country: undefined as string | undefined };
		if (!ownPin) return home.location;
		const others = home.pins.some((pin) => pin.id !== ownPin.id);
		if (others) return home.location;
		const away = milesApart(home.location.latitude, home.location.longitude, ownPin.latitude, ownPin.longitude);
		return away > 1 ? { ...home.location, latitude: ownPin.latitude, longitude: ownPin.longitude } : home.location;
	});

	function till(iso: string) {
		const d = new Date(iso);
		return d.toLocaleTimeString([], { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined }).replace(' ', '').toLowerCase();
	}
	function firstName(name: string) {
		return name.trim().split(/\s+/)[0] || name;
	}
	function setMode(next: 'live' | 'building') {
		picked = next;
		const url = new URL(page.url);
		url.searchParams.set('mode', next);
		url.searchParams.delete('view');
		history.replaceState(history.state, '', `${url.pathname}${url.search}`);
	}
	function milesApart(aLat: number, aLng: number, bLat: number, bLng: number): number {
		const R = 3959;
		const dLat = ((bLat - aLat) * Math.PI) / 180;
		const dLng = ((bLng - aLng) * Math.PI) / 180;
		const la1 = (aLat * Math.PI) / 180;
		const la2 = (bLat * Math.PI) / 180;
		const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
		return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
	}
	onMount(() => {
		// The map fetches nearby places once, on mount. A precise cookie can be another city.
		// Wait for a granted fix, and move the center before that fetch when the device has moved.
		mounted = true;
		if (!home || !navigator.geolocation) return;
		const source = home.locationSource;
		const lat = home.location.latitude;
		const lng = home.location.longitude;
		locating = true;
		let cancelled = false;
		(async () => {
			let read = source !== 'precise';
			try {
				if (navigator.permissions?.query) {
					const perm = await navigator.permissions.query({ name: 'geolocation' });
					if (perm.state === 'granted') read = true;
					else if (perm.state === 'denied') read = false;
				}
			} catch {
				/* keep the non-precise prompt */
			}
			if (!read || cancelled) {
				locating = false;
				return;
			}
			navigator.geolocation.getCurrentPosition(
				async (pos) => {
					if (cancelled) return;
					const moved = milesApart(lat, lng, pos.coords.latitude, pos.coords.longitude) > 1;
					if (source !== 'precise' || moved) {
						const saved = await setLocation(pos.coords.latitude, pos.coords.longitude)
							.then(() => true)
							.catch(() => false);
						if (!cancelled && saved) await invalidateAll();
					}
					if (!cancelled) locating = false;
				},
				() => {
					if (!cancelled) locating = false;
				},
				{ maximumAge: 0, timeout: 8_000 }
			);
		})();
		return () => {
			cancelled = true;
		};
	});
</script>

{#snippet modeSwitch(which: string)}
	<div class="hsw hsw-{which}" role="tablist" aria-label="Home mode">
		<button type="button" role="tab" aria-selected={mode === 'live'} class={{ on: mode === 'live' }} onclick={() => setMode('live')}>Live</button>
		<button type="button" role="tab" aria-selected={mode === 'building'} class={{ on: mode === 'building' }} onclick={() => setMode('building')}>Building</button>
	</div>
{/snippet}

{#snippet updates(rows: NonNullable<typeof home>['updates'])}
	{#each rows as row (row.id)}
		<UpdateRow pitch={row.pitch} meta={row.meta} href={row.href} />
	{/each}
{/snippet}

{#snippet weekRows()}
	{#if home && home.week.length}
		<div class="grp hwk">
			<h3 class="sh">This week</h3>
			{#each home.week as c (c.id)}
				<a class="lrow" data-testid="week-cafe" href={resolve('/places/[id]', { id: String(c.id) })}>
					<span class="ci"><Icon name="coffee" size={20} /></span>
					<div class="lm">
						<b>{c.name}</b>
						<div class="l2"><span class="stk">{#each c.who as w, i (i)}<Av name={w} size={20} />{/each}</span> {c.n} {c.n === 1 ? 'postup' : 'postups'}</div>
					</div>
					<Icon name="chev" size={18} class="mu" />
				</a>
			{/each}
		</div>
	{/if}
{/snippet}

{#if data.offline}
	<div class="offl" role="status" data-testid="offline"><Icon name="wifi" size={16} /><span>You're offline · showing what we had</span><a class="lnk sm" href={resolve('/')} onclick={(e) => { e.preventDefault(); invalidateAll(); }}>Retry</a></div>
{/if}

{#if !home}
	<div class="pad" data-testid="offline"><h1>You're offline</h1><p class="mu">The home screen needs a connection the first time.</p><button class="btn" type="button" onclick={() => invalidateAll()}>Retry</button></div>
{:else if view === 'quiet'}
	<div class="home" data-testid="quiet-map">
		<div class="map hmap">
			{#if mounted && !locating}
				<Map latitude={home.location.latitude} longitude={home.location.longitude} city={home.location.city} country={home.location.country} posts={[] as Post[]} chrome={false} showPlaces={false} />
			{/if}
			<div class="mtop">
				<a class="ib fl" href={resolve('/')} aria-label="Back"><Icon name="back" size={20} /></a>
				<span class="area-chip"><Icon name="pin" size={16} /> {area}</span>
			</div>
		</div>
		<section class="sheet-p livep">
			<span class="grab"></span>
			<div class="sp-h"><h2>This week</h2><a class="lnk sm" href={resolve('/nearby')}>List</a></div>
			{@render weekRows()}
			<a class="btn" href={resolve('/post')}><Icon name="plus" size={18} /> Post up</a>
		</section>
	</div>
{:else if view === 'overlay'}
	<div class="home" data-testid="home-overlay-alt">
		<div class="map hmap dim">
			{#if mounted && !locating}
				<Map latitude={home.location.latitude} longitude={home.location.longitude} city={home.location.city} country={home.location.country} posts={home.pins as unknown as Post[]} chrome={false} showPlaces={false} />
			{/if}
		</div>
		<section class="sheet-p livep">
			<div class="hbh"><h1>What people are building</h1><a class="lnk sm" href={resolve('/projects')}>See all projects</a></div>
			{@render updates(home.updates)}
			<a class="btn lg hpost" href={resolve('/post')}><Icon name="plus" size={18} /> Post up</a>
			<a class="lnk sm" href="{resolve('/')}?mode=live">Show map</a>
		</section>
	</div>
{:else if kind === 'empty' && !locating && !home.myLive}
	<div class="home-building" data-testid="empty-area">
		<header class="nb hnb">
			<b class="brand2"><Icon name="coffee" size={16} /> postup</b>
			<span class="nr">
				{#if me}<a class="ib" href={resolve('/me')} aria-label="Profile"><Av name={me.displayName || me.username} src={me.avatarUrl} size={30} /></a>{/if}
			</span>
		</header>
		<div class="pad hbld">
			<h1>Nobody's posted up near {area} yet</h1>
			<div class="hbh">
				<h2>What people are building</h2>
				<a class="lnk sm" href={resolve('/projects')}>See all projects</a>
			</div>
			{#if home.projects?.length}
				<HomeProjects projects={home.projects} />
			{:else if home.updates.length}
				{@render updates(home.updates)}
			{:else}
				<p class="mu sm">Projects from around the city show up here.</p>
			{/if}
			<a class="btn sec hall" href={resolve('/projects')}><Icon name="folder" size={18} /> See all projects</a>
			<div class="hinv">
				<h2>Working nearby today?</h2>
				<a class="btn lg hpost" href={resolve('/post')}><Icon name="plus" size={18} /> Post up</a>
			</div>
		</div>
	</div>
{:else if mode === 'building'}
	<div class="home-building" data-testid="home-building">
		<header class="nb hnb">
			<b class="brand2"><Icon name="coffee" size={16} /> postup</b>
			{@render modeSwitch('bar')}
			<span class="nr"></span>
		</header>
		<div class="pad hbld">
			{#if kind === 'live' && newest}
				<div class="hban" data-testid="live-banner">
					<span class="dot"></span>
					<span class="who"><Av name={newest.name} src={newest.avatarUrl} size={22} /> <b>{firstName(newest.name)}</b> just posted up nearby</span>
					<button type="button" class="lnk sm" onclick={() => setMode('live')}>See map</button>
				</div>
			{/if}
			<Welcome id="home" text="Post up at a cafe. See who's working nearby." />
			{#if kind === 'lately'}
				<div class="sp-h"><h2>Lately around here</h2><a class="lnk sm" href={resolve('/nearby')}>See all on Nearby</a></div>
				<div class="grp">
					{#each home.lately as row (row.id)}
						<a class="lrow" href={row.username ? resolve('/u/[username]', { username: row.username }) : resolve('/postups/[id]', { id: String(row.id) })}>
							<Av name={row.who} src={row.avatarUrl} size={44} />
							<div class="lm">
								<b>{row.who} posted up at {row.cafe}</b>
								<div class="l2">{row.when}{#if row.projectName} · {row.projectName}{/if}{#if row.joined} · {row.joined} joined{/if}</div>
							</div>
							<Icon name="chev" size={18} class="mu" />
						</a>
					{/each}
				</div>
			{/if}
			<div class="hbh">
				<h1>What people are building</h1>
				<a class="lnk sm" href={resolve('/projects')}>See all projects</a>
			</div>
			{#if home.projects?.length}
				<HomeProjects projects={home.projects} />
			{:else if home.updates.length}
				{@render updates(home.updates)}
			{:else}
				<div class="estate"><h2>Be the first here</h2><p class="mu">Post up at a cafe or share what you're building, and people nearby will see it.</p></div>
			{/if}
			<a class="btn sec hall" href={resolve('/projects')}><Icon name="folder" size={18} /> See all projects</a>
			<a class="btn lg hpost" href={resolve('/post')}><Icon name="plus" size={18} /> Post up</a>
			{#if kind === 'live'}{@render weekRows()}{/if}
		</div>
	</div>
{:else}
	<div class="home" data-testid="home">
		<div class="map hmap">
			{#if mounted && !locating}
				<Map latitude={mapCenter.latitude} longitude={mapCenter.longitude} city={mapCenter.city} country={mapCenter.country} posts={home.pins as unknown as Post[]} chrome={false} />
			{/if}
			<div class="mtop">
				<span class="brand hbr"><Icon name="coffee" size={16} /> postup</span>
				{@render modeSwitch('ph')}
				<span class="area-chip"><Icon name="pin" size={16} /> {area}</span>
				<a class="ib fl" href="{resolve('/')}?view=quiet" aria-label="Locate"><Icon name="locate" size={20} /></a>
			</div>
		</div>
		<section class="sheet-p livep" data-testid="live-now">
			<span class="grab"></span>
			{@render modeSwitch('dk')}
			{#if home.myLive}
				<a class="lrow you-live" data-testid="live-bar" href={resolve('/postups/[id]', { id: String(home.myLive.id) })}>
					<span class="ci"><span class="dot"></span></span>
					<div class="lm"><b>You're live</b><div class="l2">{home.myLive.activity}</div></div>
					<Icon name="chev" size={18} class="mu" />
				</a>
			{/if}
			{#if home.live.length}
				<div class="sp-h"><h2>Live now</h2><span class="mu sm">{home.live.length} nearby</span></div>
				{#each home.live as p (p.id)}
					<a class="lrow" href={resolve('/postups/[id]', { id: String(p.id) })}>
						<Av name={p.name} src={p.avatarUrl} size={44} />
						<div class="lm">
							<div class="l1"><b>{p.name}</b><span class="dot"></span><span class="ok">Live</span></div>
							<div class="l2">{p.cafe} · till {till(p.endsAt)}</div>
							{#if p.project}<span class="tag">{p.project}</span>{/if}
						</div>
						<Icon name="chev" size={18} class="mu" />
					</a>
				{/each}
			{:else}
				<div class="hinv">
					<h2>Working somewhere today?</h2>
					<p class="mu sm">Post up and people nearby will see you on the map.</p>
					<a class="btn" href={resolve('/post')}><Icon name="plus" size={18} /> Post up</a>
				</div>
			{/if}
			{@render weekRows()}
		</section>
	</div>
{/if}

<style>
	.dim { filter: saturate(0.7) brightness(0.85); }
</style>
