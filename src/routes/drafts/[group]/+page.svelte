<script lang="ts">
	/**
	 * Review one project's drafts side by side: the project suggestion on the left (editable for a
	 * new project, a diff for edits to an existing one), its update drafts on the right as the real
	 * tweet cards. Group actions approve the project and every update, or reject them all.
	 */
	import { onMount } from 'svelte';
	import { afterNavigate, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import UpdateDraftReview from '$lib/components/drafts/UpdateDraftReview.svelte';
	import CoverPick from '$lib/components/ui/CoverPick.svelte';
	import ProjectThumb from '$lib/components/ui/ProjectThumb.svelte';
	import { asCover, coverChoices, firstImage } from '$lib/project-cover';
	import { gate } from '$lib/gate';
	import { ApiError, editProject, reviewDraft } from '$lib/api/client';
	import type { Draft, ProjectCover, UpdateMedia } from '$lib/contracts';

	let { data } = $props();

	onMount(() => {
		if (!data.signedIn) gate('drafts', '/drafts');
	});

	const g = $derived(data.group);
	const TYPES = { software: 'Software', art: 'Art', writing: 'Writing', business: 'Business', activities: 'Activities' } as const;
	const BADGE = { new: 'New project', existing: 'Edits to existing', postups: 'Past postups' } as const;
	const FIELD: Record<string, string> = { name: 'Name', type: 'Type', shortDescription: 'One line', description: 'Description', active: 'Active' };

	const text = (v: unknown) => (v == null ? '' : String(v));
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

	const create = $derived(g?.projectDrafts.find((d) => d.action === 'create') ?? null);
	const edits = $derived(g?.projectDrafts.filter((d) => d.action === 'update') ?? []);
	const pendingProject = $derived(g?.projectDrafts.filter((d) => d.status === 'pending') ?? []);
	const pendingUpdates = $derived(g?.updates.filter((d) => d.status === 'pending') ?? []);
	const pendingPostups = $derived(g?.postups.filter((d) => d.status === 'pending') ?? []);
	const waiting = $derived(!!create && create.status === 'pending');
	const projectId = $derived(g?.projectId ?? create?.project?.id ?? 0);
	const anyPending = $derived(pendingProject.length + pendingUpdates.length + pendingPostups.length > 0);

	/** The new-project form. Filled from the draft on arrival, after each action and on prev/next. */
	const blank = () => ({
		name: text(create?.payload.name),
		type: text(create?.payload.type) || 'software',
		shortDescription: text(create?.payload.shortDescription),
		description: text(create?.payload.description),
		cover: asCover(create?.payload.cover)
	});
	let form = $state<{ name: string; type: string; shortDescription: string; description: string; cover: ProjectCover | null }>({ name: '', type: 'software', shortDescription: '', description: '', cover: null });
	/** Cover pictures to pick from: the group's update media, newest first. */
	const choices = $derived(coverChoices([...(g?.updates ?? [])].reverse().map((d) => (Array.isArray(d.payload.media) ? (d.payload.media as UpdateMedia[]) : null))));
	/** An existing project's cover, saved straight to the project (it is not a draft). */
	let existingCover = $state<ProjectCover | null>(null);
	/** On a phone the project starts as a short card; Edit opens the full form. Desktop always shows the form. */
	let editingProject = $state(false);
	const resetForm = () => (form = blank());
	afterNavigate(() => {
		resetForm();
		existingCover = g?.current?.coverMedia ?? null;
		editingProject = false;
		message = '';
		error = '';
	});
	function projectChanges(): Record<string, unknown> {
		if (!create) return {};
		const out: Record<string, unknown> = {};
		for (const k of ['name', 'type', 'shortDescription', 'description'] as const) if (form[k] !== text(create.payload[k])) out[k] = form[k];
		const was = asCover(create.payload.cover);
		if ((form.cover?.url ?? null) !== (was?.url ?? null) || (form.cover?.alt ?? '') !== (was?.alt ?? ''))
			out.cover = form.cover ? { url: form.cover.url, alt: form.cover.alt?.trim() || null } : null;
		return out;
	}

	let busy = $state(false);
	let message = $state('');
	let error = $state('');
	// The note lives in the fixed bottom bar, so it never pushes the cards around; it fades after a while.
	$effect(() => {
		if (!message) return;
		const t = setTimeout(() => (message = ''), 6000);
		return () => clearTimeout(t);
	});
	/** The description without the markdown icon image, for the short card. */
	const summaryText = (v: string) => v.replace(/!\[[^\]]*\]\([^)\s]+\)/g, '').trim();

	async function act(d: Draft, action: 'accept' | 'save' | 'reject' | 'reopen', edits?: Record<string, unknown>) {
		if (busy) return;
		busy = true;
		error = '';
		message = '';
		try {
			const r = (await reviewDraft(d.id, action, edits && Object.keys(edits).length ? edits : undefined)) as { withdrawn?: number; reopened?: number } | undefined;
			const what = d.action === 'create' ? 'Project' : d.action === 'update' ? 'Project edit' : d.action === 'postup' ? 'Past postup' : 'Update';
			message =
				action === 'accept'
					? `${what} approved.`
					: action === 'save'
						? 'Saved. The agent can no longer change this draft.'
						: action === 'reopen'
							? `${what} is back for review${r?.reopened ? `, with ${plural(r.reopened, 'update', 'updates')}` : ''}.`
							: `${what} rejected${r?.withdrawn ? `; its ${plural(r.withdrawn, 'update was', 'updates were')} withdrawn too` : ''}.`;
			await invalidateAll();
			// Keep unsaved project edits when acting on an update; refill after the project changed.
			if (d.action === 'create') {
				resetForm();
				editingProject = false;
			}
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Something went wrong. Try again.';
		} finally {
			busy = false;
		}
	}

	async function approveAll() {
		if (busy || !g) return;
		busy = true;
		error = '';
		message = '';
		let done = 0;
		try {
			for (const d of pendingProject) {
				const e = d.action === 'create' ? projectChanges() : {};
				await reviewDraft(d.id, 'accept', Object.keys(e).length ? e : undefined);
			}
			for (const d of [...pendingUpdates, ...pendingPostups]) {
				await reviewDraft(d.id, 'accept');
				done++;
			}
			message = `Approved ${pendingProject.length ? 'the project and ' : ''}${plural(done, 'draft', 'drafts')}.`;
		} catch (e) {
			error = `${e instanceof ApiError ? e.message : 'Something went wrong.'} ${done} approved before that; the rest are still here.`;
		} finally {
			busy = false;
			await invalidateAll();
			resetForm();
		}
	}

	async function rejectAll() {
		if (busy || !g) return;
		busy = true;
		error = '';
		message = '';
		try {
			if (create?.status === 'pending') {
				await reviewDraft(create.id, 'reject');
				for (const d of edits.filter((x) => x.status === 'pending')) await reviewDraft(d.id, 'reject');
			} else {
				for (const d of [...pendingProject, ...pendingUpdates, ...pendingPostups]) await reviewDraft(d.id, 'reject');
			}
			message = 'Rejected everything in this group.';
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Something went wrong. Try again.';
		} finally {
			busy = false;
			await invalidateAll();
			resetForm();
		}
	}

	/** The project's picture: its (draft) cover, an old markdown image, else the newest update picture. */
	const icon = $derived(
		(create ? form.cover?.url : g?.current?.coverMedia?.url) ??
			firstImage(text(create?.payload.description) || g?.current?.description || '') ??
			choices[0]?.url ??
			null
	);

	async function saveExistingCover() {
		if (busy || !g?.current) return;
		busy = true;
		error = '';
		message = '';
		try {
			await editProject(g.current.id, { cover: existingCover ? { url: existingCover.url, alt: existingCover.alt?.trim() || null } : null });
			message = existingCover ? 'Cover saved.' : 'Cover removed.';
			await invalidateAll();
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Could not save the cover. Try again.';
		} finally {
			busy = false;
		}
	}
</script>

{#snippet decided(d: Draft, label: string)}
	<div class="line {d.status}" data-testid="project-draft-done" data-status={d.status}>
		<span class="dot" aria-hidden="true"></span>
		<span class="sm">
			<b>{d.status === 'applied' ? 'Approved' : d.status === 'rejected' ? 'Rejected' : 'Withdrawn'}</b> · {label}
		</span>
		{#if d.status === 'rejected'}<button type="button" class="mini" disabled={busy} onclick={() => act(d, 'reopen')} data-testid="undo-project">Undo</button>{/if}
		{#if d.status === 'applied' && projectId}<a class="mini" href={resolve('/projects/[id]', { id: String(projectId) })}>Open</a>{/if}
	</div>
{/snippet}

<div class="acctscr rev" data-testid="draft-review">
	<TopBar title={g?.name ?? 'Drafts'} href="/drafts" />
	{#if !data.signedIn || !g}
		<div class="pad"><p class="mu">Sign in to review what your agents drafted.</p></div>
	{:else}
		<div class="top">
			<div class="rt">
				<span class="badge {g.kind}">{BADGE[g.kind]}</span>
				<span class="sm" data-testid="review-counts">
					{plural(pendingProject.length, 'project draft', 'project drafts')} · {plural(pendingUpdates.length, 'update', 'updates')} waiting
				</span>
			</div>
			<nav class="pn" aria-label="Other projects">
				{#if g.prev}<a class="mini" href={resolve('/drafts/[group]', { group: g.prev })} data-testid="prev-group">← Previous</a>{/if}
				<a class="mini" href={resolve('/drafts')}>All</a>
				{#if g.next}<a class="mini" href={resolve('/drafts/[group]', { group: g.next })} data-testid="next-group">Next →</a>{/if}
			</nav>
		</div>

		<div class="cols">
			<section class="left" aria-label="Project">
				<div class="pane">
					{#if g.kind === 'postups'}
						<h2>Past postups</h2>
						<p class="mu sm">Sessions an agent says you worked at a cafe. Each is published as an ended postup, never as live.</p>
					{:else if create}
						<div class="ph-head">
							<ProjectThumb src={icon} size={48} eager />
							<div><h2>{form.name || 'New project'}</h2><span class="mu xs">Suggested by {create.agent.label || `Agent ${create.agent.ref}`} · {when(create.createdAt)}</span></div>
						</div>
						{#if create.status === 'pending'}
							<div class="sum" class:open={editingProject} data-testid="project-summary">
								{#if icon}<img class="sum-cover" src={icon} alt={form.cover?.alt ?? ''} data-testid="summary-cover" />{/if}
								<p class="sum-meta"><span class="badge">{TYPES[form.type as keyof typeof TYPES] ?? form.type}</span>{#if form.shortDescription}<span class="sm"> {form.shortDescription}</span>{/if}</p>
								{#if summaryText(form.description)}<p class="sum-desc sm">{summaryText(form.description)}</p>{/if}
								<div class="row">
									<button type="button" class="btn" disabled={busy} onclick={() => act(create, 'accept', projectChanges())} data-testid="approve-project-card">Approve</button>
									<button type="button" class="btn sec" disabled={busy} onclick={() => (editingProject = true)} data-testid="edit-project">Edit</button>
									<button type="button" class="btn sec" disabled={busy} onclick={() => act(create, 'reject')} data-testid="reject-project-card">Reject</button>
								</div>
							</div>
							<form
								class="pf"
								class:open={editingProject}
								data-testid="project-form"
								onsubmit={(e) => {
									e.preventDefault();
									act(create, 'accept', projectChanges());
								}}
							>
								<div class="lbl"><span>Cover</span><CoverPick bind:value={form.cover} {choices} fallback={choices[0]?.url ?? null} disabled={busy} /></div>
								<label><span>Name</span><input bind:value={form.name} maxlength="80" required data-testid="project-name" /></label>
								<label><span>Type</span>
									<select bind:value={form.type} data-testid="project-type">{#each Object.entries(TYPES) as [v, label] (v)}<option value={v}>{label}</option>{/each}</select></label>
								<label><span>One line</span><input bind:value={form.shortDescription} maxlength="200" /></label>
								<label><span>Description</span><textarea rows="7" bind:value={form.description}></textarea></label>
								<div class="row">
									<button type="submit" class="btn" disabled={busy} data-testid="approve-project">Approve project</button>
									<button type="button" class="btn sec" disabled={busy} onclick={() => act(create, 'save', projectChanges())} data-testid="save-project">Save edits</button>
									<button type="button" class="btn sec" disabled={busy} onclick={() => act(create, 'reject')} data-testid="reject-project">Reject</button>
									<button type="button" class="btn sec phone" onclick={() => (editingProject = false)}>Close</button>
								</div>
							</form>
						{:else}
							{@render decided(create, text(create.payload.name))}
							<dl class="ro">
								<dt>Type</dt><dd>{text(create.payload.type)}</dd>
								<dt>One line</dt><dd>{text(create.payload.shortDescription)}</dd>
								<dt>Description</dt><dd class="long">{text(create.payload.description)}</dd>
							</dl>
						{/if}
					{:else if g.current}
						<div class="ph-head">
							<ProjectThumb src={icon} size={48} eager />
							<div><h2>{g.current.name}</h2><a class="xs" href={resolve('/projects/[id]', { id: String(g.current.id) })}>Open project</a></div>
						</div>
						{#each edits as d (d.id)}
							{#if d.status === 'pending'}
								<div class="diff" data-testid="project-edit" data-draft-id={d.id}>
									<b class="sm">Suggested changes</b>
									<table>
										<thead><tr><th scope="col">Field</th><th scope="col">Now</th><th scope="col">Suggested</th></tr></thead>
										<tbody>
											{#each Object.entries(d.payload) as [k, v] (k)}
												<tr>
													<th scope="row">{FIELD[k] ?? k}</th>
													{#if k === 'cover'}
														<td class="old">{#if g.current.coverMedia}<img class="dthumb" src={g.current.coverMedia.url} alt="" />{:else}none{/if}</td>
														<td class="new">{#if asCover(v)}<img class="dthumb" src={asCover(v)?.url} alt={asCover(v)?.alt ?? ''} />{:else}Remove the cover{/if}</td>
													{:else}
														<td class="old">{text(g.current[k as keyof typeof g.current])}</td>
														<td class="new">{text(v)}</td>
													{/if}
												</tr>
											{/each}
										</tbody>
									</table>
									<div class="row">
										<button type="button" class="btn" disabled={busy} onclick={() => act(d, 'accept')} data-testid="approve-edit">Approve changes</button>
										<button type="button" class="btn sec" disabled={busy} onclick={() => act(d, 'reject')} data-testid="reject-edit">Reject</button>
									</div>
								</div>
							{:else}
								{@render decided(d, 'Suggested changes')}
							{/if}
						{/each}
						{#if !edits.some((d) => d.status === 'pending')}
							<dl class="ro" data-testid="project-current">
								<dt>Type</dt><dd>{g.current.type}</dd>
								<dt>One line</dt><dd>{g.current.shortDescription}</dd>
								<dt>Description</dt><dd class="long">{g.current.description}</dd>
							</dl>
						{/if}
						<details class="cov" data-testid="existing-cover">
							<summary>Cover picture</summary>
							<CoverPick bind:value={existingCover} {choices} fallback={choices[0]?.url ?? null} disabled={busy} />
							<button type="button" class="btn sec" disabled={busy || (existingCover?.url ?? null) === (g.current.coverMedia?.url ?? null) && (existingCover?.alt ?? '') === (g.current.coverMedia?.alt ?? '')} onclick={saveExistingCover} data-testid="save-cover">Save cover</button>
						</details>
					{/if}
				</div>

				<div class="group-actions" data-testid="group-actions">
					<div class="live" aria-live="polite">
						{#if error}<p class="err sm" role="alert">{error}</p>{/if}
						{#if message}<p class="ok sm" data-testid="review-message">{message}</p>{/if}
					</div>
					{#if anyPending}
						{#if waiting && pendingUpdates.length}<p class="mu xs hint">Updates can't go live before their project. This approves the project, then each update.</p>{/if}
						<div class="ga">
							<button type="button" class="btn" disabled={busy} onclick={approveAll} data-testid="approve-group">
								{#if pendingProject.length}<span>Approve project<span class="wide"> + {plural(pendingUpdates.length + pendingPostups.length, 'update', 'updates')}</span><span class="narrow"> + {pendingUpdates.length + pendingPostups.length}</span></span>{:else}Approve {plural(pendingUpdates.length + pendingPostups.length, 'draft', 'drafts')}{/if}
							</button>
							<button type="button" class="btn sec" disabled={busy} onclick={rejectAll} data-testid="reject-group">Reject all</button>
						</div>
					{:else}
						<div class="ga">
							{#if g.next}
								<a class="btn next" href={resolve('/drafts/[group]', { group: g.next })} data-testid="next-big">All done here · Next project →</a>
							{:else}
								<a class="btn next" href={resolve('/drafts')} data-testid="next-big">All done · Back to drafts</a>
							{/if}
						</div>
					{/if}
				</div>
			</section>

			<section class="right" aria-label="Updates">
				{#if g.updates.length}
					<h2 class="sh">Updates <span class="mu sm">({plural(g.updates.length, 'draft', 'drafts')}, oldest first)</span></h2>
					<div class="ups">
						{#each g.updates as d (d.id)}
							<UpdateDraftReview {d} {projectId} projectName={g.name} projectIcon={icon} {waiting} {busy} onact={act} />
						{/each}
					</div>
				{:else if g.kind !== 'postups'}
					<p class="mu sm">No update drafts for this project.</p>
				{/if}
				{#if g.postups.length}
					<h2 class="sh">Past postups</h2>
					{#each g.postups as d (d.id)}
						{#if d.status === 'pending'}
							<article class="pcard" data-testid="postup-draft" data-draft-id={d.id}>
								<b>{text(d.payload.activity)}</b>
								<span class="mu sm">at {d.place?.name} · {d.payload.startedAt ? when(text(d.payload.startedAt)) : ''} · {text(d.payload.hours)} h{#if d.postupProject} · {d.postupProject.name}{/if}</span>
								<div class="row">
									<button type="button" class="btn" disabled={busy} onclick={() => act(d, 'accept')}>Approve</button>
									<button type="button" class="btn sec" disabled={busy} onclick={() => act(d, 'reject')}>Reject</button>
								</div>
							</article>
						{:else}
							{@render decided(d, text(d.payload.activity))}
						{/if}
					{/each}
				{/if}
			</section>
		</div>
	{/if}
</div>

<style>
	.btn:disabled,
	.mini:disabled {
		opacity: 0.45;
		box-shadow: none;
		cursor: not-allowed;
	}
	.rev {
		padding-bottom: calc(32px + env(safe-area-inset-bottom, 0px));
	}
	.top,
	.cols {
		max-width: 1180px;
		margin: 0 auto;
		padding: 0 16px;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding-top: 8px;
	}
	.rt {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.pn {
		display: flex;
		gap: 6px;
	}
	.cols {
		display: grid;
		grid-template-columns: 1fr;
		gap: 20px;
		padding-top: 8px;
	}
	@media (min-width: 900px) {
		.cols {
			grid-template-columns: minmax(320px, 400px) minmax(0, 1fr);
			align-items: start;
		}
		.left {
			position: sticky;
			top: calc(64px + env(safe-area-inset-top, 0px));
			max-height: calc(100vh - 80px);
			overflow: auto;
		}
	}
	.pane {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 14px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 16px;
		background: var(--pu-surface, #fff);
	}
	:global([data-theme='night']) .pane,
	:global([data-theme='night']) .pcard {
		background: rgba(255, 255, 255, 0.04);
		border-color: rgba(255, 255, 255, 0.1);
	}
	.ph-head {
		display: flex;
		gap: 12px;
		align-items: center;
	}
	.ph-head h2 {
		margin: 0;
		font-size: 1.15rem;
	}
	.pf {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 0.9rem;
	}
	input,
	textarea,
	select {
		width: 100%;
		box-sizing: border-box;
		font: inherit;
		padding: 8px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 8px;
		background: var(--pu-surface, #fff);
		color: inherit;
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
	.ro {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 4px 10px;
		margin: 0;
		font-size: 0.9rem;
	}
	.ro dt {
		color: var(--pu-muted);
	}
	.ro dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.ro .long {
		white-space: pre-line;
		max-height: 16em;
		overflow: auto;
	}
	.diff {
		display: flex;
		flex-direction: column;
		gap: 8px;
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 0.85rem;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		vertical-align: top;
		padding: 6px;
		border-bottom: 1px solid var(--pu-border, #e3e3df);
		overflow-wrap: anywhere;
	}
	td.old {
		color: var(--pu-muted);
		text-decoration: line-through;
		text-decoration-color: rgb(217 58 58 / 0.6);
	}
	td.new {
		background: var(--pu-accent-soft, #e7f6ee);
	}
	.group-actions {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: 12px;
	}
	.ga {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.group-actions .btn {
		height: 48px;
	}
	.live:not(:has(p)) {
		display: none;
	}
	.live p {
		margin: 0;
	}
	.next {
		display: flex;
		align-items: center;
		justify-content: center;
		text-decoration: none;
	}
	.sum,
	.narrow {
		display: none;
	}
	.phone {
		display: none;
	}
	@media (max-width: 899px) {
		.rev {
			/* Room for the fixed action bar and its note. */
			padding-bottom: calc(150px + env(safe-area-inset-bottom, 0px));
		}
		.group-actions {
			position: fixed;
			left: 0;
			right: 0;
			bottom: 0;
			z-index: 40;
			margin: 0;
			padding: 8px 12px calc(8px + env(safe-area-inset-bottom, 0px));
			gap: 6px;
			background: var(--pu-surface, #fff);
			border-top: 1px solid var(--pu-border, #e3e3df);
			box-shadow: 0 -6px 20px rgb(0 0 0 / 0.08);
		}
		.group-actions .hint {
			display: none;
		}
		.ga {
			flex-direction: row;
		}
		.group-actions .btn {
			height: 48px;
			flex: 2 1 0;
			font-size: 0.95rem;
			padding: 0 10px;
		}
		.group-actions .btn.sec {
			flex: 1 1 0;
		}
		/* Phone: a short project card first; Edit swaps in the full form. */
		.sum {
			display: flex;
			flex-direction: column;
			gap: 8px;
		}
		.sum.open,
		.pf:not(.open) {
			display: none;
		}
		.phone {
			display: inline-flex;
		}
	}
	/* A one-line Approve on small phones: "Approve project + 3". */
	@media (max-width: 480px) {
		.group-actions .wide {
			display: none;
		}
		.group-actions .narrow {
			display: inline;
		}
	}
	.sum-cover {
		width: 100%;
		aspect-ratio: 16 / 9;
		max-height: 180px;
		object-fit: cover;
		border-radius: 12px;
		background: var(--pu-surface-2, #efefec);
	}
	.lbl {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 0.9rem;
	}
	.dthumb {
		width: 72px;
		height: 48px;
		object-fit: cover;
		border-radius: 6px;
		display: block;
	}
	.cov summary {
		cursor: pointer;
		font-weight: 700;
		min-height: 40px;
		display: flex;
		align-items: center;
	}
	.cov[open] {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.sum-meta,
	.sum-desc {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.sum-desc {
		color: var(--pu-muted);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	:global([data-theme='night']) .group-actions {
		background: var(--pu-surface, #15171d);
	}
	@media (min-width: 900px) {
		:global([data-theme='night']) .group-actions {
			background: none;
		}
	}
	.ups {
		display: flex;
		flex-direction: column;
		gap: 18px;
		max-width: 600px;
	}
	.sh {
		font-size: 1.05rem;
		margin: 4px 0 10px;
	}
	.pcard {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 12px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 14px;
		margin-bottom: 10px;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 12px;
	}
	.line .sm {
		flex: 1;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--pu-muted, #6b6b67);
		flex: none;
	}
	.line.applied .dot {
		background: var(--pu-accent, #0f9d63);
	}
	.line.rejected .dot {
		background: var(--pu-danger, #d93a3a);
	}
	.mini {
		display: inline-flex;
		align-items: center;
		min-height: 36px;
		padding: 0 12px;
		border-radius: 10px;
		border: 1px solid var(--pu-border, #e3e3df);
		background: var(--pu-surface, #fff);
		color: inherit;
		font: inherit;
		font-size: 0.85rem;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}
	.badge {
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
