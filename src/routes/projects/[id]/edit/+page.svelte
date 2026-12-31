<script lang="ts">
	/** Owner edit: name, one line, description and the cover (picked from the updates or uploaded). */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import CoverPick from '$lib/components/ui/CoverPick.svelte';
	import { ApiError, editProject } from '$lib/api/client';
	import type { ProjectCover } from '$lib/contracts';
	import { coverChoices } from '$lib/project-cover';

	let { data } = $props();
	const p = $derived(data.project);
	// The form starts from the project as loaded; later loads (none here) would not reset it.
	const start = () => ({
		name: data.project.name,
		short: data.project.short,
		description: data.project.description ?? data.project.about,
		cover: data.project.coverMedia as ProjectCover | null
	});
	let form = $state(start());
	let busy = $state(false);
	let message = $state('');
	const choices = $derived(coverChoices(data.updates.map((u) => u.card.media)));
	const fallback = $derived(choices[0]?.url ?? null);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		message = '';
		try {
			const fields: Parameters<typeof editProject>[1] = {};
			const was = start();
			if (form.name !== was.name) fields.name = form.name;
			if (form.short !== was.short) fields.shortDescription = form.short;
			if (form.description !== was.description) fields.description = form.description;
			if (JSON.stringify(form.cover) !== JSON.stringify(was.cover)) fields.cover = form.cover ? { url: form.cover.url, alt: form.cover.alt?.trim() || null } : null;
			if (Object.keys(fields).length) await editProject(p.id, fields);
			await goto(resolve('/projects/[id]', { id: String(p.id) }), { invalidateAll: true });
		} catch (err) {
			message = err instanceof ApiError ? err.message : 'Could not save. Try again.';
		} finally {
			busy = false;
		}
	}
</script>

<form class="formscr" onsubmit={submit} data-testid="project-edit-form">
	<TopBar title="Edit project" href="/projects/{p.id}" />
	<div class="pad form">
		{#if !data.isOwner}
			<p class="mu">Only the owner can edit this project.</p>
		{:else}
			<h2 class="sh">Cover</h2>
			<CoverPick bind:value={form.cover} {choices} {fallback} disabled={busy} />
			<label for="pn">Name</label>
			<input id="pn" class="in" maxlength="80" required bind:value={form.name} data-testid="edit-name" />
			<label for="ps">One line</label>
			<input id="ps" class="in" maxlength="200" bind:value={form.short} data-testid="edit-short" />
			<label for="pd">Description</label>
			<textarea id="pd" class="in" rows="8" bind:value={form.description} data-testid="edit-description"></textarea>
			{#if message}<p class="err" role="alert">{message}</p>{/if}
		{/if}
	</div>
	{#if data.isOwner}
		<div class="cta"><button class="btn" disabled={busy} data-testid="save-project-edit">{busy ? 'Saving…' : 'Save'}</button></div>
	{/if}
</form>

<style>
	.sh {
		font-size: 1rem;
		margin: 0;
	}
</style>
