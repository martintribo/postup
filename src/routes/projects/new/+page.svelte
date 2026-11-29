<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import Seg from '$lib/components/ui/Seg.svelte';
	import PhotoPick from '$lib/components/ui/PhotoPick.svelte';
	import { ApiError } from '$lib/api/client';
	import { createProject } from '$lib/projects/api';
	import { askSignIn } from '$lib/signin.svelte';

	let { data } = $props();
	let type = $state('game');
	let busy = $state(false);
	let message = $state('');
	const signedIn = $derived(data.signedIn || !!page.data.user);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!signedIn) {
			askSignIn({ title: 'Almost there', sub: 'Sign in to create your project.', next: page.url.pathname + page.url.search });
			return;
		}
		const form = e.currentTarget as HTMLFormElement;
		const fd = new FormData(form);
		const cover = fd.get('cover');
		busy = true;
		message = '';
		try {
			const created = await createProject({
				name: String(fd.get('name') ?? ''),
				type,
				short: String(fd.get('short') ?? ''),
				cover: cover instanceof File && cover.size > 0 ? cover : null
			});
			const back = page.url.searchParams.get('back');
			if (back === 'post') await goto(`/post?project=${created.project.id}`);
			else await goto(`/projects/${created.project.id}`);
		} catch (err) {
			message = err instanceof ApiError ? err.message : 'Could not create the project';
		} finally {
			busy = false;
		}
	}
</script>

<form class="formscr scr-project-new" onsubmit={submit} data-testid="project-new">
	<TopBar title="New project" href="/projects" />
	<div class="pad form">
		<PhotoPick name="cover" variant="cover" label="Add cover" />
		<label for="pn">Name</label>
		<input id="pn" class="in" name="name" required maxlength="80" placeholder="Pixel Garden" />
		<label for="pk">Kind</label>
		<Seg name="type" bind:value={type} options={[{ v: 'software', label: 'Code' }, { v: 'game', label: 'Game' }, { v: 'art', label: 'Art' }, { v: 'other', label: 'Other' }]} />
		<label for="ps">One line</label>
		<input id="ps" class="in" name="short" maxlength="140" placeholder="A tiny pixel-art farming game" />
		{#if message}<p class="err" role="alert">{message}</p>{/if}
	</div>
	<div class="cta"><button class="btn" disabled={busy} data-testid="create-project">{busy ? 'Creating…' : 'Create'} {#if !signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button></div>
</form>
