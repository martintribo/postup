<script lang="ts">
	import { goto } from '$app/navigation';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import PhotoPick from '$lib/components/ui/PhotoPick.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import { ApiError } from '$lib/api/client';
	import { postUpdate } from '$lib/projects/api';
	import { askSignIn } from '$lib/signin.svelte';

	let { data } = $props();
	let busy = $state(false);
	let message = $state('');
	let pitchText = $state('');
	const pitchCount = $derived([...pitchText].length);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!data.signedIn) {
			askSignIn({ title: 'Almost there', sub: 'Sign in to post your update.', next: `/projects/${data.project.id}/update` });
			return;
		}
		const fd = new FormData(e.currentTarget as HTMLFormElement);
		const image = fd.get('image');
		busy = true;
		message = '';
		try {
			await postUpdate(data.project.id, {
				pitch: String(fd.get('pitch') ?? ''),
				title: String(fd.get('title') ?? ''),
				notes: String(fd.get('notes') ?? ''),
				image: image instanceof File && image.size > 0 ? image : null
			});
			await goto(`/projects/${data.project.id}`);
		} catch (err) {
			message = err instanceof ApiError ? err.message : 'Could not post the update';
		} finally {
			busy = false;
		}
	}
</script>

<form class="formscr scr-project-update" onsubmit={submit} data-testid="project-update">
	<TopBar title="Update" href="/projects/{data.project.id}" />
	<div class="pad form">
		<label for="up">Pitch</label>
		<input id="up" class="in" name="pitch" maxlength="60" required placeholder="Corneria II playable" bind:value={pitchText} data-testid="pitch" />
		<p class="mu sm">{pitchCount}/60 · One line for lists: what's new, like you'd tell a friend.</p>
		<label for="ut">Title</label>
		<input id="ut" class="in" name="title" maxlength="120" placeholder="Optional longer title" />
		<label for="un">Notes</label>
		<textarea id="un" class="in" name="notes" rows="4" placeholder="What changed? What's next?"></textarea>
		<PhotoPick name="image" label="Add image" />
		{#if message}<p class="err" role="alert">{message}</p>{/if}
		{#if data.signedIn && !data.isOwner}<p class="mu sm">Only the owner can post an update.</p>{/if}
	</div>
	<div class="cta"><button class="btn" disabled={busy} data-testid="post-update">{busy ? 'Posting…' : 'Post update'} {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button></div>
</form>
