<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import MediaPick, { type PickedMedia } from '$lib/components/ui/MediaPick.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import { ApiError } from '$lib/api/client';
	import { UPDATE_TEXT_MAX } from '$lib/contracts';
	import { postUpdate } from '$lib/projects/api';
	import { askSignIn } from '$lib/signin.svelte';

	let { data } = $props();
	let busy = $state(false);
	let message = $state('');
	let pitchText = $state('');
	let notes = $state('');
	let title = $state('');
	let article = $state('');
	let media = $state<PickedMedia[]>([]);
	const pitchCount = $derived([...pitchText].length);
	const notesCount = $derived([...notes].length);
	const uploading = $derived(media.some((m) => m.busy));

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!data.signedIn) {
			askSignIn({ title: 'Almost there', sub: 'Sign in to post your update.', next: `/projects/${data.project.id}/update` });
			return;
		}
		if (uploading) {
			message = 'Wait for the uploads to finish.';
			return;
		}
		if (media.some((m) => m.error)) {
			message = 'Remove the uploads that failed, then post.';
			return;
		}
		busy = true;
		message = '';
		try {
			await postUpdate(data.project.id, {
				pitch: pitchText,
				notes,
				title: title.trim() || undefined,
				article: article.trim() || undefined,
				media: media.filter((m) => m.url).map((m) => ({ url: m.url!, alt: m.alt.trim() || null, poster: m.poster }))
			});
			await goto(resolve('/projects/[id]', { id: String(data.project.id) }));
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
		<p class="mu xs"><span>{pitchCount} / 60</span> · One line for lists: what's new, like you'd tell a friend.</p>
		<label for="un">Post</label>
		<textarea id="un" class="in" name="notes" rows="4" maxlength={UPDATE_TEXT_MAX} placeholder="What changed? What's next?" bind:value={notes} data-testid="notes"></textarea>
		<p class="mu xs" class:over={notesCount > UPDATE_TEXT_MAX - 20}>{notesCount} / {UPDATE_TEXT_MAX}</p>
		<MediaPick bind:items={media} />
		<details class="art" data-testid="article-toggle">
			<summary>Add an article <span class="mu xs">(optional, for the full story)</span></summary>
			<label for="ut">Article title</label>
			<input id="ut" class="in" name="title" maxlength="120" bind:value={title} data-testid="article-title" />
			<label for="ua">Article</label>
			<textarea id="ua" class="in" name="article" rows="8" placeholder="Paragraphs, **bold**, - lists and links work." bind:value={article} data-testid="article"></textarea>
		</details>
		{#if message}<p class="err" role="alert">{message}</p>{/if}
		{#if data.signedIn && !data.isOwner}<p class="mu sm">Only the owner can post an update.</p>{/if}
	</div>
	<div class="cta"><button class="btn" disabled={busy || uploading} data-testid="post-update">{busy ? 'Posting…' : uploading ? 'Uploading…' : 'Post update'} {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button></div>
</form>

<style>
	.art summary {
		cursor: pointer;
		font-weight: 700;
		min-height: 40px;
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.art[open] {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.over {
		color: var(--pu-danger, #d93a3a);
	}
</style>
