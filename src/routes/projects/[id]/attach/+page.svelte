<script lang="ts">
	import { goto } from '$app/navigation';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import Seg from '$lib/components/ui/Seg.svelte';
	import { ApiError } from '$lib/api/client';
	import { postUpForProject } from '$lib/projects/api';
	import { askSignIn } from '$lib/signin.svelte';

	let { data } = $props();
	let placeId = $state(0);
	let when = $state('now');
	let until = $state('2h');
	let busy = $state(false);
	let message = $state('');

	$effect(() => {
		if (!placeId && data.places[0]) placeId = data.places[0].id;
	});

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!data.signedIn) {
			askSignIn({ title: 'Almost there', sub: 'Sign in to post up for this project.', next: `/projects/${data.project.id}/attach` });
			return;
		}
		if (!placeId) {
			message = 'Pick where you are';
			return;
		}
		busy = true;
		message = '';
		try {
			const created = await postUpForProject(data.project.id, {
				placeId,
				when: when === 'earlier' ? 'earlier' : 'now',
				until: until === '1h' || until === '3h' ? until : '2h'
			});
			// Earlier is already over, so the posted-up screen (live only) does not apply.
			if (created.earlier) await goto(`/projects/${data.project.id}`);
			else await goto(`/postups/${created.post.id}?posted=1`);
		} catch (err) {
			message = err instanceof ApiError ? err.message : 'Could not post up';
		} finally {
			busy = false;
		}
	}
</script>

<form class="formscr scr-project-attach" onsubmit={submit} data-testid="project-attach">
	<TopBar title="Post up" href="/projects/{data.project.id}" />
	<div class="pad form">
		<label for="proj">Project</label>
		<div class="field" id="proj"><span class="ci sm pj"><Icon name="folder" size={16} /></span><div class="lm"><b>{data.project.name}</b></div></div>
		<label>Where</label>
		{#if data.places.length}
			<div class="chips">
				{#each data.places as cafe (cafe.id)}
					<button type="button" class="chip" class:on={placeId === cafe.id} onclick={() => (placeId = cafe.id)}>{cafe.name}</button>
				{/each}
			</div>
		{:else}
			<p class="mu sm">No cafes loaded yet. Try again in a moment.</p>
		{/if}
		<label>When</label>
		<Seg name="when" bind:value={when} options={[{ v: 'now', label: 'Now' }, { v: 'earlier', label: 'I was here earlier' }]} />
		<label>Until</label>
		<Seg name="until" bind:value={until} options={[{ v: '1h', label: '1h' }, { v: '2h', label: '2h' }, { v: '3h', label: '3h' }]} />
		<p class="mu xs">I was here earlier adds it to the cafe's recent activity.</p>
		{#if message}<p class="err" role="alert">{message}</p>{/if}
	</div>
	<div class="cta"><button class="btn" disabled={busy} data-testid="post-up-submit">{busy ? 'Posting…' : 'Post up'} {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button></div>
</form>
