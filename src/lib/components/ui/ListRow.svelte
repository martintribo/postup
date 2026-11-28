<script lang="ts">
	import Icon from './Icon.svelte';

	/** Mockup list row: title, secondary line, chevron. */
	let { title, sub = '', href }: { title: string; sub?: string; href: string } = $props();
</script>

<a class="lrow" {href} data-testid="list-row">
	<div class="lm"><b>{title}</b>{#if sub}<div class="l2">{sub}</div>{/if}</div>
	<Icon name="chev" size={18} class="mu" />
</a>
