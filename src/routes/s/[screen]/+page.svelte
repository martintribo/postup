<script lang="ts">
	import TopBar from '$lib/components/ui/TopBar.svelte';

	let { data } = $props();
	const screen = $derived(data.screen);
</script>

<div class="formscr" data-screen={screen.id} data-testid="screen-placeholder">
	<TopBar title={screen.title} href="/" />
	<div class="pad">
		<p class="mu sm">{screen.kind} · {screen.group} · {screen.area}</p>
		<h1>{screen.title}</h1>
		<p>Screen <code>{screen.id}</code></p>
		{#if screen.href}
			<p><a class="btn" href={screen.href}>Open {screen.href}</a></p>
		{:else}
			<p class="mu sm">No separate product route yet. This placeholder names the screen for the area agent.</p>
		{/if}
	</div>
</div>
