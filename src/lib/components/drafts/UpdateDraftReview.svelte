<script lang="ts">
	/**
	 * One update draft in the group review (/drafts/[group]): the real tweet card it will become,
	 * with Approve, Edit and Reject. Edit covers the text, pitch, article title and body, the date,
	 * and the media (remove or reorder). A decided draft collapses to one line, with Undo for a reject.
	 */
	import UpdateCard from '$lib/components/ui/UpdateCard.svelte';
	import { UPDATE_TEXT_MAX, type Draft, type UpdateCardView, type UpdateMedia } from '$lib/contracts';

	let {
		d,
		projectId,
		projectName,
		projectIcon = null,
		waiting = false,
		busy = false,
		onact
	}: {
		d: Draft;
		projectId: number;
		projectName: string;
		projectIcon?: string | null;
		/** Its project draft is still pending, so it can't be approved on its own yet. */
		waiting?: boolean;
		busy?: boolean;
		onact: (d: Draft, action: 'accept' | 'save' | 'reject' | 'reopen', edits?: Record<string, unknown>) => void;
	} = $props();

	const text = (v: unknown) => (v == null ? '' : String(v));
	const mediaOf = (): UpdateMedia[] => (Array.isArray(d.payload.media) ? (d.payload.media as UpdateMedia[]) : []);
	const toLocalInput = (iso: unknown) => {
		const t = new Date(text(iso));
		if (Number.isNaN(t.getTime())) return '';
		return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
	};
	const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

	let editing = $state(false);
	let form = $state({ body: '', pitch: '', title: '', article: '', occurredAt: '' });
	let media = $state<UpdateMedia[]>([]);

	function start() {
		form = {
			body: text(d.payload.body),
			pitch: text(d.payload.pitch),
			title: text(d.payload.title),
			article: text(d.payload.article),
			occurredAt: toLocalInput(d.payload.occurredAt)
		};
		media = [...mediaOf()];
		editing = true;
	}

	/** Only what changed, typed the way the API expects. */
	function changes(): Record<string, unknown> {
		const out: Record<string, unknown> = {};
		for (const k of ['body', 'pitch', 'title', 'article'] as const) if (form[k] !== text(d.payload[k])) out[k] = form[k];
		if (form.occurredAt && form.occurredAt !== toLocalInput(d.payload.occurredAt)) out.occurredAt = new Date(form.occurredAt).toISOString();
		if (JSON.stringify(media) !== JSON.stringify(mediaOf())) out.media = media;
		return out;
	}

	function move(i: number, by: number) {
		const j = i + by;
		if (j < 0 || j >= media.length) return;
		const next = [...media];
		[next[i], next[j]] = [next[j], next[i]];
		media = next;
	}

	const card = $derived.by((): UpdateCardView => {
		const p = d.payload;
		const at = text(p.occurredAt) || d.createdAt;
		const src = editing ? { ...p, ...form, occurredAt: form.occurredAt ? new Date(form.occurredAt).toISOString() : at } : p;
		return {
			id: d.id,
			projectId,
			projectName,
			projectIcon,
			pitch: src.pitch ? text(src.pitch) : null,
			title: src.title ? text(src.title) : null,
			text: text(src.body).replace(/!\[[^\]]*\]\([^)\s]+\)/g, '').trim(),
			media: editing ? media : mediaOf(),
			article: src.article ? text(src.article) : null,
			at: text(src.occurredAt) || at,
			when: when(text(src.occurredAt) || at)
		};
	});
	const count = $derived([...form.body].length);
	const status = $derived(d.status);
	const note = $derived(d.revisions.at(-1)?.note ?? null);
</script>

{#if status === 'pending'}
	<article class="ud" data-testid="update-draft" data-draft-id={d.id}>
		<div class="meta mu xs">
			<span>{d.agent.label || `Agent ${d.agent.ref}`}</span>
			{#if d.editedBy}<span class="tag" data-testid="edited-by">Edited by {d.editedBy === 'owner' ? 'you' : 'agent'}</span>{/if}
		</div>
		<UpdateCard u={card} onremove={editing ? (i) => (media = media.filter((_, k) => k !== i)) : undefined} />
		{#if editing}
			<form
				class="edit"
				onsubmit={(e) => {
					e.preventDefault();
					onact(d, 'accept', changes());
				}}
			>
				{#if media.length > 1}
					<div class="order" aria-label="Media order">
						{#each media as m, i (m.url)}
							<div class="om">
								<span class="xs">{i + 1}. {m.kind === 'video' ? 'Video' : 'Picture'}{m.alt ? `: ${m.alt}` : ''}</span>
								<button type="button" class="mini" aria-label="Move item {i + 1} earlier" disabled={i === 0} onclick={() => move(i, -1)}>↑</button>
								<button type="button" class="mini" aria-label="Move item {i + 1} later" disabled={i === media.length - 1} onclick={() => move(i, 1)}>↓</button>
							</div>
						{/each}
					</div>
				{/if}
				<label><span>Post text <span class="mu xs" class:over={count > UPDATE_TEXT_MAX}>{count} / {UPDATE_TEXT_MAX}</span></span>
					<textarea rows="4" bind:value={form.body} data-testid="edit-body"></textarea></label>
				<label><span>Pitch (one line for lists, 60 characters)</span><input maxlength="60" bind:value={form.pitch} /></label>
				<label><span>Date</span><input type="datetime-local" bind:value={form.occurredAt} /></label>
				<label><span>Article title</span><input bind:value={form.title} /></label>
				<label><span>Article (markdown, optional)</span><textarea rows="6" bind:value={form.article}></textarea></label>
				{#if waiting}<p class="mu sm">Approve the project first; Save keeps your edits.</p>{/if}
				<div class="row">
					<button type="submit" class="btn" disabled={busy || waiting} data-testid="save-approve">Save and approve</button>
					<button type="button" class="btn sec" disabled={busy} onclick={() => onact(d, 'save', changes())} data-testid="save">Save</button>
					<button type="button" class="btn sec" onclick={() => (editing = false)}>Cancel</button>
				</div>
			</form>
		{:else}
			{#if waiting}<p class="mu sm" data-testid="waits-on-project">Approve the project first. This update goes on it.</p>{/if}
			<div class="row">
				<button type="button" class="btn" disabled={busy || waiting} onclick={() => onact(d, 'accept')} data-testid="approve">Approve</button>
				<button type="button" class="btn sec" disabled={busy} onclick={start} data-testid="edit">Edit</button>
				<button type="button" class="btn sec" disabled={busy} onclick={() => onact(d, 'reject')} data-testid="reject">Reject</button>
			</div>
		{/if}
	</article>
{:else}
	<div class="ud decided {status}" data-testid="update-draft-done" data-draft-id={d.id} data-status={status}>
		<span class="dot" aria-hidden="true"></span>
		<span class="sm">
			<b>{status === 'applied' ? 'Approved' : status === 'rejected' ? 'Rejected' : status === 'withdrawn' ? 'Withdrawn' : status}</b>
			· {card.text.slice(0, 70) || card.pitch || 'Update'}{card.text.length > 70 ? '…' : ''}
			{#if note && status === 'withdrawn'}<span class="mu"> ({note})</span>{/if}
		</span>
		{#if status === 'rejected'}<button type="button" class="mini" disabled={busy} onclick={() => onact(d, 'reopen')} data-testid="undo">Undo</button>{/if}
	</div>
{/if}

<style>
	.btn:disabled,
	.mini:disabled {
		opacity: 0.45;
		box-shadow: none;
		cursor: not-allowed;
	}
	.ud {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.meta {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
	}
	.tag {
		padding: 1px 8px;
		border-radius: 999px;
		background: var(--pu-surface-2, #efefec);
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
		padding: 12px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 14px;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 0.9rem;
	}
	input,
	textarea {
		width: 100%;
		box-sizing: border-box;
		font: inherit;
		padding: 8px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 8px;
		background: var(--pu-surface, #fff);
		color: inherit;
	}
	.order {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.om {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.om span {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.mini {
		min-width: 36px;
		min-height: 32px;
		border-radius: 8px;
		border: 1px solid var(--pu-border, #e3e3df);
		background: var(--pu-surface, #fff);
		color: inherit;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
		padding: 0 10px;
	}
	.decided {
		flex-direction: row;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 12px;
	}
	.decided .sm {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--pu-muted, #6b6b67);
		flex: none;
	}
	.decided.applied .dot {
		background: var(--pu-accent, #0f9d63);
	}
	.decided.rejected .dot {
		background: var(--pu-danger, #d93a3a);
	}
	.over {
		color: var(--pu-danger, #d93a3a);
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
</style>
