<script lang="ts">
	/** Mockup empty state: a title, a short line, and one action. */
	let {
		title,
		body = '',
		actionHref = null,
		actionLabel = ''
	}: { title: string; body?: string; actionHref?: string | null; actionLabel?: string } = $props();
</script>

<div class="estate" data-testid="empty">
	<h2>{title}</h2>
	{#if body}<p class="mu sm">{body}</p>{/if}
	{#if actionHref && actionLabel}<a class="btn" href={actionHref}>{actionLabel}</a>{/if}
</div>
