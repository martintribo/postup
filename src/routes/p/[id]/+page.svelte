<script lang="ts">
	/** Share-link landing (mockups #invite, #invite-ended). Cancelled uses the same next steps, not a 404. */
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Icon from '$lib/components/ui/Icon.svelte';
	import Av from '$lib/components/ui/Av.svelte';
	import { setFollow } from '$lib/api/client';
	import { askSignIn } from '$lib/signin.svelte';
	let { data } = $props();
	const i = $derived(data.invite);
	let followBusy = $state(false);

	function join(e: MouseEvent) {
		if (data.signedIn) return;
		e.preventDefault();
		askSignIn({
			title: i.ask ? `Ask ${i.first}` : `Join ${i.first}`,
			sub: i.ask ? `Sign in so ${i.first} knows who's asking.` : `Sign in so ${i.first} knows who's coming.`,
			next: `/postups/${i.id}?${i.ask ? 'ask' : 'join'}=1`
		});
	}

	async function follow() {
		if (!i.userId) return;
		if (!data.signedIn) {
			askSignIn({ title: `Follow ${i.first}`, sub: 'Sign in to follow along.', next: `/p/${i.id}?follow=1` });
			return;
		}
		if (data.following || followBusy) return;
		followBusy = true;
		try {
			await setFollow({ targetType: 'user', targetId: i.userId, on: true });
			await invalidateAll();
		} finally {
			followBusy = false;
		}
	}
</script>

<div class="scr-invite" data-testid="invite">
	<header class="nb"><span class="ib"></span><b class="brand2"><Icon name="coffee" size={16} /> postup</b><span class="nr"></span></header>
	<div class="pad done inv">
		<div class="pair" class:dimmed={i.kind !== 'live'}><Av name={i.who} src={i.avatarUrl} size={72} /></div>
		{#if i.kind === 'live'}
			<h1>{i.first} is working at {i.where} till {i.until}. Join {i.first}?</h1>
			<p>
				{#if i.projectName && i.projectId}<a class="tag" href="{resolve('/projects/[id]', { id: String(i.projectId) })}?s=1">{i.projectName}</a>{:else}<span class="mu">“{i.activity}”</span>{/if}
			</p>
			<a class="btn" href="{resolve('/postups/[id]', { id: String(i.id) })}?{i.ask ? 'ask' : 'join'}=1" data-testid="invite-join" onclick={join}>
				{i.ask ? `Ask to join ${i.first}` : `Join ${i.first}`}
				{#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}
			</a>
			<a class="btn sec" href={i.placeId ? resolve('/places/[id]', { id: String(i.placeId) }) : resolve('/postups/[id]', { id: String(i.id) })}><Icon name="pin" size={16} /> {i.cafeLabel}</a>
		{:else}
			<h1 data-testid="invite-ended">{i.kind === 'cancelled' ? 'This postup was cancelled' : 'This postup ended'}</h1>
			<p class="mu">{i.first} was at {i.where} {i.when}.</p>
			<a class="btn" href={resolve('/nearby')}>See what's nearby</a>
			{#if i.userId}
				<button class="btn sec" type="button" onclick={follow} disabled={followBusy || data.following} data-testid="invite-follow">
					{data.following ? 'Following' : `Follow ${i.first} for next time`}
					{#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}
				</button>
			{/if}
			<a class="lnk" href={resolve('/')}>Go to Home</a>
		{/if}
		<p class="mu sm">PostUp shows who's working from cafes nearby, so you can join them or post up yourself.</p>
	</div>
</div>
