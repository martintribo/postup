<script lang="ts">
	/** Where (mockup #where): nearby cafes by distance. Picking one returns to Post up. */
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	let { data } = $props();
	const nearest = $derived(data.places[0] ?? null);
	function miles(n: number) {
		if (n < 0.1) return 'Here';
		return `${n < 10 ? n.toFixed(1) : Math.round(n)} mi`;
	}
</script>

<div class="where" data-testid="where">
	<TopBar title="Where are you?" href={resolve('/post')} />
	<div class="pad">
		<a class="lrow" href={resolve('/places/add')}>
			<span class="ci"><Icon name="pin" size={20} /></span>
			<div class="lm"><b>Search cafes</b><div class="l2">Near {data.area}</div></div>
			<Icon name="chev" size={18} class="mu" />
		</a>
		<div class="grp">
			{#each data.places as p (p.id)}
				<a class="lrow" data-testid="cafe-pick" href="{resolve('/post')}?place={p.id}">
					<span class="ci"><Icon name="coffee" size={20} /></span>
					<div class="lm">
						<b>{p.name}</b>
						<div class="l2">{miles(p.miles)}{#if p.live} · {p.live} live{/if}</div>
					</div>
					<Icon name="chev" size={18} class="mu" />
				</a>
			{:else}
				<p class="mu sm">No cafes saved near {data.area} yet.</p>
			{/each}
		</div>
		<a class="btn lg" href={nearest ? `${resolve('/post')}?place=${nearest.id}` : resolve('/post')}><Icon name="plus" size={18} /> Post up</a>
	</div>
</div>

<style>
	.where { max-width: 440px; margin: 0 auto; }
	@media (min-width: 900px) {
		.where { margin-top: 8vh; border: 1px solid var(--n200); border-radius: 16px; box-shadow: var(--sh2); background: var(--n0); }
	}
</style>
