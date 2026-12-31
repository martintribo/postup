<script lang="ts">
	/**
	 * A project's cover as a small square (lists, profile, drafts). No cover, or one that fails to
	 * load, shows the folder icon instead. Lazy unless `eager` (the first one above the fold).
	 */
	import Icon from './Icon.svelte';

	let { src = null, alt = '', size = 44, radius = 12, eager = false }: { src?: string | null; alt?: string | null; size?: number; radius?: number; eager?: boolean } = $props();
	let failed = $state(false);
	const show = $derived(!!src && !failed);
</script>

{#if show}
	<img
		class="pth"
		src={src}
		alt={alt ?? ''}
		width={size}
		height={size}
		style:width="{size}px"
		style:height="{size}px"
		style:border-radius="{radius}px"
		loading={eager ? 'eager' : 'lazy'}
		decoding="async"
		onerror={() => (failed = true)}
		data-testid="project-thumb"
	/>
{:else}
	<span class="pth ph" style:width="{size}px" style:height="{size}px" style:border-radius="{radius}px" aria-hidden="true"><Icon name="folder" size={Math.round(size * 0.42)} /></span>
{/if}

<style>
	.pth {
		flex: none;
		object-fit: cover;
		background: var(--pu-surface-2, #efefec);
	}
	.ph {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		background: var(--brand-05, #eef8f3);
		color: var(--brand-7, #0b8553);
	}
	:global([data-theme='night']) .ph {
		background: rgba(255, 255, 255, 0.06);
	}
</style>
