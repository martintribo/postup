<script lang="ts">
	import Icon from './Icon.svelte';

	/** Project update as a list row: icon plus the 60-character pitch. [M1051] */
	let { pitch, meta = '', href = null }: { pitch: string; meta?: string; href?: string | null } = $props();
</script>

{#if href}
	<a class="lrow" {href} data-testid="update-row">
		<span class="ci sm pj"><Icon name="spark" size={16} /></span>
		<div class="lm"><b>{pitch}</b>{#if meta}<div class="l2">{meta}</div>{/if}</div>
		<Icon name="chev" size={18} class="mu" />
	</a>
{:else}
	<div class="lrow" data-testid="update-row">
		<span class="ci sm pj"><Icon name="spark" size={16} /></span>
		<div class="lm"><b>{pitch}</b>{#if meta}<div class="l2">{meta}</div>{/if}</div>
	</div>
{/if}
