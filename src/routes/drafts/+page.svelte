<script lang="ts">
	/**
	 * Agent drafts for the signed-in owner (docs/agent-drafts.md). Nothing here is public until
	 * approved. Approve, edit then approve, or reject; undo an update an agent published itself.
	 */
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import { gate } from '$lib/gate';
	import { ApiError, reviewDraft, revokeAgentToken, updateAgentToken } from '$lib/api/client';
	import UpdateCard from '$lib/components/ui/UpdateCard.svelte';
	import type { Draft, DraftKind, UpdateCardView, UpdateMedia } from '$lib/contracts';

	let { data } = $props();

	onMount(() => {
		if (!data.signedIn) gate('drafts', '/drafts');
	});

	const KIND: Record<DraftKind, string> = {
		create: 'New project',
		update: 'Project change',
		status_update: 'Project update',
		postup: 'Past postup'
	};

	/** Which fields the owner can edit, per kind. */
	const FIELDS: Record<
		DraftKind,
		{ key: string; label: string; long?: boolean; type?: 'datetime' | 'number' }[]
	> = {
		create: [
			{ key: 'name', label: 'Name' },
			{ key: 'shortDescription', label: 'One line' },
			{ key: 'description', label: 'Description', long: true }
		],
		update: [
			{ key: 'name', label: 'Name' },
			{ key: 'shortDescription', label: 'One line' },
			{ key: 'description', label: 'Description', long: true }
		],
		status_update: [
			{ key: 'pitch', label: 'Pitch (60 characters, for lists)' },
			{ key: 'body', label: 'Post text (280 characters)', long: true },
			{ key: 'title', label: 'Article title' },
			{ key: 'article', label: 'Article (optional, markdown)', long: true }
		],
		postup: [
			{ key: 'activity', label: 'Working on' },
			{ key: 'startedAt', label: 'Started', type: 'datetime' },
			{ key: 'hours', label: 'Hours', type: 'number' }
		]
	};

	let editing = $state<number | null>(null);
	/** Media the owner took off a draft before approving, by draft id (indexes into payload.media). */
	let removed = $state<Record<number, number[]>>({});
	let form = $state<Record<string, string>>({});
	let busy = $state<number | string | null>(null);
	let error = $state('');
	let info = $state('');

	const text = (v: unknown) => (v == null ? '' : String(v));
	const when = (iso: string) =>
		new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
	const toLocalInput = (iso: unknown) => {
		const d = new Date(text(iso));
		if (Number.isNaN(d.getTime())) return '';
		return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
	};
	const fieldsFor = (d: Draft) =>
		d.action === 'update' ? FIELDS.update.filter((f) => f.key in d.payload) : FIELDS[d.action];
	const agentName = (d: Draft) => d.agent.label || `Agent ${d.agent.ref}`;

	function startEdit(d: Draft) {
		editing = d.id;
		error = '';
		form = Object.fromEntries(
			fieldsFor(d).map((f) => [
				f.key,
				f.type === 'datetime' ? toLocalInput(d.payload[f.key]) : text(d.payload[f.key])
			])
		);
	}

	const mediaOf = (d: Draft): UpdateMedia[] =>
		Array.isArray(d.payload.media) ? (d.payload.media as UpdateMedia[]) : [];
	const keptMedia = (d: Draft) => mediaOf(d).filter((_, i) => !(removed[d.id] ?? []).includes(i));
	function removeMedia(d: Draft, keptIndex: number) {
		const all = mediaOf(d)
			.map((_, i) => i)
			.filter((i) => !(removed[d.id] ?? []).includes(i));
		removed[d.id] = [...(removed[d.id] ?? []), all[keptIndex]];
	}

	/** A status_update draft as the tweet card it will become. */
	function cardOf(d: Draft): UpdateCardView {
		const p = d.payload;
		const at = text(p.occurredAt) || d.createdAt;
		return {
			id: d.id,
			projectId: d.project?.id ?? 0,
			projectName: d.project?.name ?? 'Project',
			projectIcon: null,
			pitch: p.pitch ? text(p.pitch) : null,
			title: p.title ? text(p.title) : null,
			text: text(p.body)
				.replace(/!\[[^\]]*\]\([^)\s]+\)/g, '')
				.trim(),
			media: d.status === 'pending' ? keptMedia(d) : mediaOf(d),
			article: p.article ? text(p.article) : null,
			at,
			when: when(at)
		};
	}

	/** Only the fields that changed, typed the way the API expects. */
	function changes(d: Draft): Record<string, unknown> {
		const out: Record<string, unknown> = {};
		if ((removed[d.id] ?? []).length) out.media = keptMedia(d);
		if (editing !== d.id) return out;
		for (const f of fieldsFor(d)) {
			const v = form[f.key] ?? '';
			const before =
				f.type === 'datetime' ? toLocalInput(d.payload[f.key]) : text(d.payload[f.key]);
			if (v === before) continue;
			out[f.key] =
				f.type === 'datetime' ? new Date(v).toISOString() : f.type === 'number' ? Number(v) : v;
		}
		return out;
	}

	async function act(
		d: Draft,
		action: 'accept' | 'save' | 'reject' | 'unpublish',
		withEdits = false
	) {
		if (busy != null) return;
		busy = d.id;
		error = '';
		try {
			const edits = withEdits || action === 'accept' ? changes(d) : undefined;
			info = '';
			const r = (await reviewDraft(d.id, action, edits && Object.keys(edits).length ? edits : undefined)) as { withdrawn?: number } | undefined;
			if (action === 'reject' && r?.withdrawn)
				info = `Rejected. Its ${r.withdrawn} update ${r.withdrawn === 1 ? 'draft was' : 'drafts were'} withdrawn too.`;
			editing = null;
			delete removed[d.id];
			await invalidateAll();
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Something went wrong. Try again.';
		} finally {
			busy = null;
		}
	}

	/** Update drafts waiting on a project draft are shown under it, not on their own. */
	const pendingIds = $derived(new Set(data.pending.map((d) => d.id)));
	const childrenOf = (d: Draft) => data.pending.filter((k) => k.projectDraft?.id === d.id);
	const topLevel = $derived(data.pending.filter((d) => !(d.projectDraft && pendingIds.has(d.projectDraft.id))));
	const waiting = (d: Draft) => !!d.projectDraft && pendingIds.has(d.projectDraft.id);

	async function approveAll(project: Draft, kids: Draft[]) {
		if (busy != null) return;
		busy = project.id;
		error = '';
		info = '';
		let done = 0;
		try {
			const edits = changes(project);
			await reviewDraft(project.id, 'accept', Object.keys(edits).length ? edits : undefined);
			for (const k of kids) {
				const e = changes(k);
				await reviewDraft(k.id, 'accept', Object.keys(e).length ? e : undefined);
				delete removed[k.id];
				done++;
			}
			info = `Approved ${text(project.payload.name) || 'the project'} and ${done} ${done === 1 ? 'update' : 'updates'}.`;
		} catch (e) {
			error = `${e instanceof ApiError ? e.message : 'Something went wrong.'} ${done} of ${kids.length} updates were approved; the rest are still here.`;
		} finally {
			busy = null;
			editing = null;
			await invalidateAll();
		}
	}

	async function revoke(id: string) {
		busy = id;
		error = '';
		try {
			await revokeAgentToken(id);
			await invalidateAll();
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Could not revoke the token.';
		} finally {
			busy = null;
		}
	}

	async function setToken(id: string, change: { label?: string | null; autoPublish?: boolean }) {
		busy = id;
		error = '';
		try {
			await updateAgentToken(id, change);
			await invalidateAll();
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Could not save the token setting.';
		} finally {
			busy = null;
		}
	}
</script>

{#snippet preview(d: Draft)}
	{@const p = d.payload}
	<div class="pv" data-testid="draft-preview">
		{#if d.action === 'create'}
			<b>{text(p.name)}</b>
			{#if p.shortDescription}<div class="mu">{text(p.shortDescription)}</div>{/if}
			{#if p.description && p.description !== p.shortDescription}<p class="desc">
					{text(p.description)}
				</p>{/if}
		{:else if d.action === 'update'}
			<div class="mu sm">Changes to <b>{d.project?.name}</b></div>
			<dl>
				{#each Object.entries(p) as [k, v] (k)}
					<dt>{k}</dt>
					<dd>{text(v)}</dd>
				{/each}
			</dl>
		{:else if d.action === 'status_update'}
			<div class="mu sm">
				On <b>{d.project?.name}</b> · {p.occurredAt ? when(text(p.occurredAt)) : ''}{#if (removed[d.id] ?? []).length}
					· <span data-testid="media-removed">{removed[d.id].length} removed; approving publishes the rest</span>{/if}
			</div>
			<UpdateCard
				u={cardOf(d)}
				onremove={d.status === 'pending' ? (i) => removeMedia(d, i) : undefined}
			/>
		{:else}
			<b>{text(p.activity)}</b>
			<div class="mu">
				at {d.place?.name} · {p.startedAt ? when(text(p.startedAt)) : ''} · {text(p.hours)} h{#if d.postupProject}
					· {d.postupProject.name}{/if}
			</div>
			<div class="mu sm">Published as a past postup, never as live.</div>
		{/if}
	</div>
{/snippet}

{#snippet draftCard(d: Draft)}
	<article class="card" data-testid="draft" data-draft-id={d.id}>
		<header>
			<span class="kind">{KIND[d.action]}</span>
			<span class="mu sm">{agentName(d)} · {when(d.createdAt)}</span>
		</header>
		{#if d.editedBy}<div class="tag" data-testid="edited-by">
				Edited by {d.editedBy === 'owner' ? 'you' : 'agent'}
			</div>{/if}
		{#if editing === d.id}
			<form
				class="edit"
				onsubmit={(e) => {
					e.preventDefault();
					act(d, 'accept', true);
				}}
			>
				{#each fieldsFor(d) as f (f.key)}
					<label>
						<span>{f.label}</span>
						{#if f.long}
							<textarea rows="5" bind:value={form[f.key]} name={f.key}></textarea>
						{:else if f.type === 'datetime'}
							<input type="datetime-local" bind:value={form[f.key]} name={f.key} />
						{:else if f.type === 'number'}
							<input type="number" min="1" max="12" bind:value={form[f.key]} name={f.key} />
						{:else}
							<input bind:value={form[f.key]} name={f.key} />
						{/if}
					</label>
				{/each}
				<div class="row">
					<button type="submit" class="btn" disabled={busy === d.id}>Save and approve</button>
					<button
						type="button"
						class="btn sec"
						disabled={busy === d.id}
						onclick={() => act(d, 'save', true)}>Save</button
					>
					<button type="button" class="btn sec" onclick={() => (editing = null)}
						>Cancel</button
					>
				</div>
			</form>
		{:else}
			{@render preview(d)}
			{#if waiting(d)}<p class="mu sm" data-testid="waits-on-project">
				Approve the project "{d.projectDraft?.name}" first. This update goes on that project.
			</p>{/if}
			<div class="row">
				<button
					type="button"
					class="btn"
					disabled={busy === d.id || waiting(d)}
					onclick={() => act(d, 'accept')}>Approve</button
				>
				<button
					type="button"
					class="btn sec"
					disabled={busy === d.id}
					onclick={() => startEdit(d)}>Edit</button
				>
				<button
					type="button"
					class="btn sec"
					disabled={busy === d.id}
					onclick={() => act(d, 'reject')}>Reject</button
				>
			</div>
		{/if}
	</article>
{/snippet}

<div class="acctscr" data-testid="drafts">
	<TopBar title="Drafts" />
	<div class="wrap">
		{#if !data.signedIn}
			<p class="mu">Sign in to review what your agents drafted.</p>
		{:else}
			{#if error}<p class="err" role="alert">{error}</p>{/if}
			{#if info}<p class="ok sm" role="status" data-testid="drafts-info">{info}</p>{/if}
			<p class="mu sm">
				Nothing here is public until you approve it. Agents can change a draft until you edit it;
				after that it's yours.
			</p>

			<h2>Waiting for review ({data.pending.length})</h2>
			{#if data.pending.length === 0}
				<p class="mu" data-testid="drafts-empty">No drafts waiting.</p>
			{/if}
			{#each topLevel as d (d.id)}
				{@const kids = childrenOf(d)}
				{#if kids.length}
					<section class="group" data-testid="draft-group" data-draft-id={d.id}>
						{@render draftCard(d)}
						<div class="kids">
							<div class="mu sm">{kids.length} update {kids.length === 1 ? 'draft' : 'drafts'} for this project</div>
							{#each kids as k (k.id)}{@render draftCard(k)}{/each}
						</div>
						<button type="button" class="btn" disabled={busy != null} onclick={() => approveAll(d, kids)} data-testid="approve-all"
							>Approve project and {kids.length} {kids.length === 1 ? 'update' : 'updates'}</button
						>
					</section>
				{:else}
					{@render draftCard(d)}
				{/if}
			{/each}

			{#if data.published.length}
				<h2>Published by agents</h2>
				{#each data.published as d (d.id)}
					<article class="card" data-testid="published" data-draft-id={d.id}>
						<header>
							<span class="kind"
								>{d.status === 'published' ? 'Published by agent' : 'Unpublished'}</span
							>
							<span class="mu sm">{agentName(d)} · {when(d.createdAt)}</span>
						</header>
						{@render preview(d)}
						{#if d.status === 'published'}
							<div class="row">
								<button
									type="button"
									class="btn sec"
									disabled={busy === d.id}
									onclick={() => act(d, 'unpublish')}>Unpublish</button
								>
							</div>
						{/if}
					</article>
				{/each}
			{/if}

			<h2>Agent tokens</h2>
			{#if data.tokens.length === 0}
				<p class="mu">
					No active tokens. <a href={resolve('/projects/agent')}>Make one</a> for an agent.
				</p>
			{:else}
				{#each data.tokens as t (t.id)}
					<div class="card tok" data-testid="token">
						<label>
							<span>Name</span>
							<input
								value={t.label ?? ''}
								placeholder={`Agent ${t.agentSessionId.slice(0, 6)}`}
								onchange={(e) =>
									setToken(t.id, { label: (e.currentTarget as HTMLInputElement).value })}
							/>
						</label>
						<label class="check">
							<input
								type="checkbox"
								checked={t.autoPublish}
								disabled={busy === t.id}
								onchange={(e) =>
									setToken(t.id, { autoPublish: (e.currentTarget as HTMLInputElement).checked })}
							/>
							<span>Publish updates without review</span>
						</label>
						<div class="mu sm">
							{t.mcp ? 'MCP connection' : 'Token'} · {t.scope} scope · expires {when(t.expiresAt)}
						</div>
						<button type="button" class="btn sec" disabled={busy === t.id} onclick={() => revoke(t.id)}>Revoke</button>
					</div>
				{/each}
				<p class="mu sm"><a href={resolve('/projects/agent')}>Make or revoke tokens</a></p>
			{/if}
		{/if}
	</div>
</div>

<style>
	.group {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 10px;
		border: 1px dashed var(--pu-border, #e3e3df);
		border-radius: 18px;
	}
	.kids {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding-left: 12px;
		border-left: 3px solid var(--pu-accent-soft, #e7f6ee);
	}
	.wrap {
		max-width: 640px;
		margin: 0 auto;
		padding: 12px 16px 96px;
	}
	h2 {
		font-size: 1.05rem;
		margin: 22px 0 8px;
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
	.tag {
		align-self: flex-start;
		font-size: 0.75rem;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--pu-soft, rgba(0, 0, 0, 0.06));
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
	dl {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 2px 10px;
		margin: 4px 0 0;
	}
	dt {
		color: var(--pu-muted);
	}
	dd {
		margin: 0;
		white-space: pre-line;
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
	.edit {
		display: flex;
		flex-direction: column;
		gap: 10px;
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
	input:not([type='checkbox']),
	textarea {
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
	.err {
		color: var(--pu-danger, #b42318);
	}
</style>
