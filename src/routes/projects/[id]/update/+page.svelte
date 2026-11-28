<script lang="ts">
	import { enhance } from '$app/forms';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import PhotoPick from '$lib/components/ui/PhotoPick.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import { askSignIn } from '$lib/signin.svelte';
	let { data, form } = $props();
	let busy = $state(false);
	let pitchText = $derived(form?.pitch ?? '');
	const pitchCount = $derived([...pitchText].length);
</script>

<form class="formscr scr-project-update" method="POST" enctype="multipart/form-data" use:enhance={({ cancel }) => { if (!data.signedIn) { cancel(); askSignIn({ title: 'Almost there', sub: 'Sign in to post your update.' }); return; } busy = true; return async ({ update }) => { await update(); busy = false; }; }} data-testid="project-update">
	<TopBar title="Update" href="/projects/{data.project.id}" />
	<div class="pad form">
		<label for="up">Pitch</label>
		<input id="up" class="in" name="pitch" maxlength="60" required placeholder="Corneria II playable" bind:value={pitchText} data-testid="pitch" />
		<p class="mu sm">{pitchCount}/60 · One line for lists: what's new, like you'd tell a friend.</p>
		<label for="ut">Title</label>
		<input id="ut" class="in" name="title" maxlength="120" placeholder="Optional longer title" value={form?.title ?? ''} />
		<label for="un">Notes</label>
		<textarea id="un" class="in" name="notes" rows="4" placeholder="What changed? What's next?">{form?.notes ?? ''}</textarea>
		<PhotoPick name="image" label="Add image" />
		{#if form?.message}<p class="err" role="alert">{form.message}</p>{/if}
	</div>
	<div class="cta"><button class="btn" disabled={busy}>{busy ? 'Posting…' : 'Post update'} {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button></div>
</form>
