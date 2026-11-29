<script lang="ts">
	/** Mockup #me. Signed out: empty profile and the sign-in sheet. Signed in: your profile, on this URL. */
	import { onMount } from 'svelte';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import ProfileScreen from '$lib/components/inbox/ProfileScreen.svelte';
	import { gate } from '$lib/gate';
	let { data } = $props();
	onMount(() => {
		if (!data.signedIn) gate('me', '/me');
	});
</script>

{#if data.profile}
	<ProfileScreen profile={data.profile} isMe={true} requests={data.requests} signedIn={true} following={false} />
{:else}
	<div class="acctscr scr-me" data-testid="me-gate">
		<TopBar>{#snippet right()}<a class="ib" href="/settings" aria-label="Settings"><Icon name="settings" size={20} /></a>{/snippet}</TopBar>
		<div class="pad prof">
			<div class="phd">
				<span class="av" style="--c:var(--n300);width:88px;height:88px"><Icon name="user" size={36} /></span>
				<h1>You</h1>
				<p class="mu">Your postups, projects and regular cafes show up here.</p>
				<button class="btn" onclick={() => gate('me', '/me')}>Sign in</button>
			</div>
		</div>
	</div>
{/if}
