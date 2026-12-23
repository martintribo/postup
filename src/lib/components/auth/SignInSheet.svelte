<script lang="ts">
	/** "Continue with Apple / Google" sheet, shown at the moment someone acts (post, join, ask). */
	import { resolve } from '$app/paths';
	import { signInHref } from '$lib/signin.svelte';
	let {
		providers = [],
		next = '/',
		reason = 'Sign in to continue'
	}: { providers?: string[]; next?: string; reason?: string } = $props();
	const label: Record<string, string> = { apple: 'Continue with Apple', google: 'Continue with Google', mock: 'Continue (dev mock)' };
	const href = (p: string) => signInHref(p, next);
</script>

{#if providers.length}
	<div class="pu-sheet" data-testid="signin-sheet">
		<p class="pu-sheet-reason">{reason}</p>
		{#each providers as p (p)}
			<a class="pu-btn pu-btn-{p}" href={href(p)} data-sveltekit-reload>{label[p] ?? p}</a>
		{/each}
		<p class="pu-sheet-fine" data-testid="signin-legal">Nothing is posted for you. By continuing you agree to the <a href={resolve('/terms')}>Terms</a> and <a href={resolve('/privacy')}>Privacy Policy</a>.</p>
	</div>
{/if}

<style>
	.pu-sheet {
		display: grid;
		gap: 10px;
		padding: 16px;
		background: var(--pu-surface);
		color: var(--pu-text);
		border: var(--pu-border-width) solid var(--pu-border);
		border-radius: var(--pu-radius);
		box-shadow: var(--pu-shadow);
		font-family: var(--pu-font);
	}
	.pu-sheet-reason { margin: 0 0 4px; font-weight: 600; }
	.pu-sheet-fine { margin: 4px 0 0; font-size: 12px; color: var(--pu-muted); }
	.pu-sheet-fine a { color: inherit; text-decoration: underline; }
	.pu-btn {
		display: block;
		text-align: center;
		padding: 12px;
		border-radius: calc(var(--pu-radius) - 4px);
		border: var(--pu-border-width) solid var(--pu-border);
		font-weight: 600;
		text-decoration: none;
		color: var(--pu-text);
		background: var(--pu-surface);
	}
	.pu-btn-apple { background: #000; color: #fff; border-color: #000; }
</style>
