<script lang="ts">
	/** Cafe search (mockup #where-search). A map "add" link can still confirm a new place. */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import GooglePlaceSearch from '$lib/components/GooglePlaceSearch.svelte';
	import { createPlace } from '$lib/api/client';
	let { data } = $props();
	let saving = $state(false);
	let edited = $state<string | null>(null);
	let searchTimer: ReturnType<typeof setTimeout> | undefined;
	const q = $derived(edited ?? (data.q || data.prefill.name));
	const ready = $derived(Number.isFinite(data.prefill.latitude) && Number.isFinite(data.prefill.longitude) && !!data.prefill.name);

	function miles(n: number) {
		if (n < 0.1) return 'Here';
		return `${n < 10 ? n.toFixed(1) : Math.round(n)} mi`;
	}
	function applySearch(value: string) {
		const params = new URLSearchParams(location.search);
		const next = value.trim();
		if ((params.get('q') || '') === next) return;
		if (next) params.set('q', next);
		else params.delete('q');
		goto(`${resolve('/places/add')}?${params}`, { replace: true, keepFocus: true, noScroll: true });
	}
	function onType(e: Event) {
		const value = (e.currentTarget as HTMLInputElement).value;
		edited = value;
		clearTimeout(searchTimer);
		searchTimer = setTimeout(() => applySearch(value), 250);
	}
	function search(e: SubmitEvent) {
		e.preventDefault();
		clearTimeout(searchTimer);
		applySearch(q);
	}
	async function usePlace(input: { name: string; address: string; latitude: number; longitude: number; mapboxId?: string | null; googlePlaceId?: string | null }) {
		saving = true;
		try {
			const { id } = await createPlace(input);
			goto(`${resolve('/post')}?place=${id}`);
		} finally {
			saving = false;
		}
	}
</script>

<div class="where" data-testid="where-search">
	<TopBar title="Search cafes" href={resolve('/places')} />
	<div class="pad">
		<form onsubmit={search}>
			<label class="mu sm" for="q">Search cafes</label>
			<input id="q" name="q" value={q} oninput={onType} placeholder="Cafe name" autocomplete="off" />
		</form>
		<GooglePlaceSearch
			onSelect={(p) => usePlace({ name: p.name, address: p.address || p.name, latitude: p.latitude, longitude: p.longitude, googlePlaceId: p.googlePlaceId })}
		/>
		<p class="mu xs">Search powered by Google</p>
		{#if ready}
			<button class="btn" type="button" disabled={saving} onclick={() => usePlace({ name: data.prefill.name, address: data.prefill.address || data.prefill.name, latitude: data.prefill.latitude, longitude: data.prefill.longitude, mapboxId: data.prefill.mapboxId || null, googlePlaceId: data.prefill.googlePlaceId || null })}>
				Use {data.prefill.name}
			</button>
		{/if}
		<div class="grp">
			{#each data.places as p (p.id)}
				<a class="lrow" data-testid="cafe-pick" href="{resolve('/post')}?place={p.id}">
					<span class="ci"><Icon name="coffee" size={20} /></span>
					<div class="lm"><b>{p.name}</b><div class="l2">{miles(p.miles)}{#if p.address} · {p.address}{/if}{#if p.live} · {p.live} live{/if}</div></div>
					<Icon name="chev" size={18} class="mu" />
				</a>
			{:else}
				<p class="mu sm">No matches. Try another name, or pick one from the list.</p>
			{/each}
		</div>
	</div>
</div>

<style>
	.where { max-width: 440px; margin: 0 auto; }
	form { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
	input { font: inherit; padding: 10px 12px; border: 1px solid var(--n200); border-radius: 10px; background: var(--n0); color: inherit; }
	@media (min-width: 900px) {
		.where { margin-top: 8vh; border: 1px solid var(--n200); border-radius: 16px; box-shadow: var(--sh2); background: var(--n0); }
	}
</style>
