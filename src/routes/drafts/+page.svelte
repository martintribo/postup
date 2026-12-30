<script lang="ts">
	/**
	 * Agent drafts for the signed-in owner (docs/agent-drafts.md), as a list of projects. Each row
	 * opens the two-pane review at /drafts/[group]. Nothing here is public until approved.
	 */
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import { gate } from '$lib/gate';
	import { ApiError, reviewDraft, revokeAgentToken, updateAgentToken } from '$lib/api/client';
	import type { Draft, DraftGroupSummary } from '$lib/contracts';

	let { data } = $props();

	onMount(() => {
		if (!data.signedIn) gate('drafts', '/drafts');
	});

	let sort = $state<'pending' | 'name'>('pending');
	let busy = $state<number | string | null>(null);
	let error = $state('');

	const pendingOf = (g: DraftGroupSummary) => g.pending.project + g.pending.updates + g.pending.postups;
	const active = $derived(
		data.groups
			.filter((g) => pendingOf(g) > 0)
			.sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : 0))
	);
	const done = $derived(data.groups.filter((g) => pendingOf(g) === 0));
	const totalUpdates = $derived(active.reduce((n, g) => n + g.pending.updates, 0));

	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	function counts(g: DraftGroupSummary) {
		const parts: string[] = [];
		if (g.pending.project) parts.push(g.kind === 'new' ? '1 project' : plural(g.pending.project, 'project edit', 'project edits'));
		if (g.pending.updates) parts.push(plural(g.pending.updates, 'update', 'updates'));
		if (g.pending.withMedia) parts.push(`${g.pending.withMedia} with media`);
		if (g.pending.postups) parts.push(plural(g.pending.postups, 'past postup', 'past postups'));
		return parts.join(' · ') || 'Nothing waiting';
	}
	const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');
	function range(g: DraftGroupSummary) {
		if (!g.from) return '';
		const a = day(g.from);
		const b = day(g.to);
		return a === b ? a : `${a} – ${b}`;
	}
	const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
	const agentName = (d: Draft) => d.agent.label || `Agent ${d.agent.ref}`;
	const BADGE = { new: 'New project', existing: 'Edits to existing', postups: 'Past postups' } as const;

	async function run(id: number | string, work: () => Promise<unknown>, fallback: string) {
		busy = id;
		error = '';
		try {
			await work();
			await invalidateAll();
		} catch (e) {
			error = e instanceof ApiError ? e.message : fallback;
		} finally {
			busy = null;
		}
	}
</script>

{#snippet row(g: DraftGroupSummary)}
	<a class="grow" href={resolve('/drafts/[group]', { group: g.key })} data-testid="draft-group-row" data-group={g.key}>
		{#if g.thumb}
			<img class="th" src={g.thumb} alt="" width="56" height="56" loading="lazy" />
		{:else}
			<span class="th ph"><Icon name={g.kind === 'postups' ? 'coffee' : 'folder'} size={22} /></span>
		{/if}
		<span class="gm">
			<span class="gt"><b>{g.name}</b>{#if g.type}<span class="mu xs">{g.type}</span>{/if}</span>
			<span class="badge {g.kind}">{BADGE[g.kind]}</span>
			<span class="sm" data-testid="group-counts">{counts(g)}</span>
			{#if range(g)}<span class="mu xs">{range(g)}</span>{/if}
		</span>
		<Icon name="chev" size={18} class="mu" />
	</a>
{/snippet}

<div class="acctscr" data-testid="drafts">
	<TopBar title="Drafts" />
	<div class="wrap">
		{#if !data.signedIn}
			<p class="mu">Sign in to review what your agents drafted.</p>
		{:else}
			{#if error}<p class="err" role="alert">{error}</p>{/if}
			<p class="mu sm">Nothing here is public until you approve it. Open a project to review it next to its updates.</p>

			<div class="head">
				<h2>Waiting for review</h2>
				{#if active.length > 1}
					<div class="seg" role="group" aria-label="Sort projects">
						<button type="button" class:on={sort === 'pending'} aria-pressed={sort === 'pending'} onclick={() => (sort = 'pending')}>Most waiting</button>
						<button type="button" class:on={sort === 'name'} aria-pressed={sort === 'name'} onclick={() => (sort = 'name')}>A–Z</button>
					</div>
				{/if}
			</div>
			{#if active.length}
				<p class="mu sm" data-testid="drafts-totals">
					{plural(active.length, 'project', 'projects')} to review · {plural(totalUpdates, 'update', 'updates')}
				</p>
				<div class="list" data-testid="drafts-active">{#each active as g (g.key)}{@render row(g)}{/each}</div>
			{:else}
				<p class="mu" data-testid="drafts-empty">No drafts waiting.</p>
			{/if}

			{#if done.length}
				<details class="fold" data-testid="drafts-done">
					<summary>Done ({done.length})</summary>
					<div class="list">{#each done as g (g.key)}{@render row(g)}{/each}</div>
				</details>
			{/if}

			{#if data.published.length}
				<h2>Published by agents</h2>
				{#each data.published as d (d.id)}
					<article class="card" data-testid="published" data-draft-id={d.id}>
						<header>
							<span class="kind">{d.status === 'published' ? 'Published by agent' : 'Unpublished'}</span>
							<span class="mu sm">{agentName(d)} · {when(d.createdAt)}</span>
						</header>
						<div class="pv">
							<div class="mu sm">On <b>{d.project?.name}</b></div>
							{#if d.payload.pitch}<b>{String(d.payload.pitch)}</b>{/if}
							{#if d.payload.body}<p class="desc">{String(d.payload.body)}</p>{/if}
						</div>
						{#if d.status === 'published'}
							<div class="row">
								<button type="button" class="btn sec" disabled={busy === d.id} onclick={() => run(d.id, () => reviewDraft(d.id, 'unpublish'), 'Something went wrong. Try again.')}>Unpublish</button>
							</div>
						{/if}
					</article>
				{/each}
			{/if}

			<!-- Tokens are set up once; keep them out of the way of the review. -->
			<details class="fold" data-testid="drafts-tokens">
				<summary>Agent tokens ({data.tokens.length})</summary>
				{#if data.tokens.length === 0}
					<p class="mu">No active tokens. <a href={resolve('/projects/agent')}>Make one</a> for an agent.</p>
				{:else}
					{#each data.tokens as t (t.id)}
						<div class="card tok" data-testid="token">
							<label>
								<span>Name</span>
								<input
									value={t.label ?? ''}
									placeholder={`Agent ${t.agentSessionId.slice(0, 6)}`}
									onchange={(e) => run(t.id, () => updateAgentToken(t.id, { label: (e.currentTarget as HTMLInputElement).value }), 'Could not save the token setting.')}
								/>
							</label>
							<label class="check">
								<input
									type="checkbox"
									checked={t.autoPublish}
									disabled={busy === t.id}
									onchange={(e) => run(t.id, () => updateAgentToken(t.id, { autoPublish: (e.currentTarget as HTMLInputElement).checked }), 'Could not save the token setting.')}
								/>
								<span>Publish updates without review</span>
							</label>
							<div class="mu sm">{t.mcp ? 'MCP connection' : 'Token'} · {t.scope} scope · expires {when(t.expiresAt)}</div>
							<button type="button" class="btn sec" disabled={busy === t.id} onclick={() => run(t.id, () => revokeAgentToken(t.id), 'Could not revoke the token.')}>Revoke</button>
						</div>
					{/each}
					<p class="mu sm"><a href={resolve('/projects/agent')}>Make or revoke tokens</a></p>
				{/if}
			</details>
		{/if}
	</div>
</div>

<style>
	.wrap {
		max-width: 720px;
		margin: 0 auto;
		padding: 12px 16px 96px;
	}
	h2 {
		font-size: 1.05rem;
		margin: 22px 0 8px;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}
	.seg {
		display: flex;
		gap: 2px;
		padding: 2px;
		border-radius: 999px;
		background: var(--pu-surface-2, #efefec);
	}
	.seg button {
		border: 0;
		background: none;
		font: inherit;
		font-size: 0.85rem;
		font-weight: 600;
		padding: 6px 12px;
		min-height: 32px;
		border-radius: 999px;
		color: var(--pu-muted, #6b6b67);
		cursor: pointer;
	}
	.seg button.on {
		background: var(--pu-surface, #fff);
		color: var(--pu-text, #161615);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.12);
	}
	.list {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.grow {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 14px;
		background: var(--pu-surface, #fff);
		color: inherit;
		text-decoration: none;
		min-width: 0;
	}
	:global([data-theme='night']) .grow {
		background: rgba(255, 255, 255, 0.04);
		border-color: rgba(255, 255, 255, 0.1);
	}
	.grow:focus-visible {
		outline: 2px solid var(--pu-accent, #0f9d63);
		outline-offset: 2px;
	}
	.th {
		width: 56px;
		height: 56px;
		border-radius: 12px;
		object-fit: cover;
		flex: none;
	}
	.th.ph {
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--brand-05, #eef8f3);
		color: var(--brand-7, #0b8553);
	}
	.gm {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
		flex: 1;
	}
	.gt {
		display: flex;
		align-items: baseline;
		gap: 8px;
		min-width: 0;
	}
	.gt b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.badge {
		align-self: flex-start;
		font-size: 0.72rem;
		font-weight: 700;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--pu-accent-soft, #e7f6ee);
		color: var(--pu-accent, #0f9d63);
	}
	.badge.existing {
		background: rgb(37 99 235 / 0.12);
		color: #2563eb;
	}
	.badge.postups {
		background: rgb(217 119 6 / 0.14);
		color: #b45309;
	}
	.fold summary {
		cursor: pointer;
		font-weight: 700;
		min-height: 44px;
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 16px;
		list-style: none;
	}
	.fold summary::-webkit-details-marker {
		display: none;
	}
	.fold summary::before {
		content: '›';
		display: inline-block;
		width: 1em;
		font-size: 1.2em;
		transition: transform 0.15s;
	}
	.fold[open] summary::before {
		transform: rotate(90deg);
	}
	.card {
		border: 1px solid var(--pu-border);
		border-radius: 12px;
		padding: 12px;
		margin-bottom: 10px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	header {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 10px;
	}
	.kind {
		font-weight: 700;
		font-size: 0.85rem;
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.pv {
		display: flex;
		flex-direction: column;
		gap: 4px;
		overflow-wrap: anywhere;
	}
	.desc {
		margin: 4px 0 0;
		white-space: pre-line;
		max-height: 12em;
		overflow: auto;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.row .btn {
		height: 44px;
		flex: 1 1 auto;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	label.check {
		flex-direction: row;
		align-items: center;
		gap: 8px;
	}
	input:not([type='checkbox']) {
		width: 100%;
		box-sizing: border-box;
		font: inherit;
		padding: 8px;
		border: 1px solid var(--pu-border);
		border-radius: 8px;
	}
	.mu {
		color: var(--pu-muted);
	}
	.sm {
		font-size: 0.85rem;
	}
	.xs {
		font-size: 0.75rem;
	}
	.err {
		color: var(--pu-danger, #b42318);
	}
</style>
