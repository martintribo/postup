<script lang="ts">
	/** Mockup #settings: notification toggles; Account: Blocked people, Sign out, Delete account (#delacct). */
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Sheet from '$lib/components/sheets/Sheet.svelte';
	import { deleteMe, signOut, unblockPerson, updateNotifyPrefs } from '$lib/api/client';
	import { gate } from '$lib/gate';
	let { data } = $props();
	const TOGGLES = [
		['requests', 'Join requests'],
		['joins', 'Someone joins your postup'],
		['messages', 'Messages'],
		['follows', 'People you follow post up']
	] as const;
	let delOpen = $state(false);
	let blockedOpen = $state(false);
	let localPrefs = $state<Partial<typeof data.prefs>>({});
	const prefs = $derived({ ...data.prefs, ...localPrefs });
	let busy = $state(false);

	onMount(() => {
		if (!data.signedIn) gate('settings', '/settings');
	});

	// Saves run one at a time, each with the full latest state, so quick toggles can't land out
	// of order and leave an older state behind.
	let saving: Promise<unknown> = Promise.resolve();
	function setPref(key: (typeof TOGGLES)[number][0], checked: boolean) {
		if (!data.signedIn) return;
		localPrefs = { ...localPrefs, [key]: checked };
		saving = saving
			.catch(() => undefined)
			.then(() => updateNotifyPrefs({ ...data.prefs, ...localPrefs }));
	}

	async function unblock(userId: string) {
		await unblockPerson(userId);
		await invalidateAll();
	}

	async function signOutNow() {
		await signOut();
		location.assign('/');
	}

	async function removeAccount(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		busy = true;
		await deleteMe();
		location.assign('/?deleted=1');
	}
</script>

<div class="acctscr scr-settings" data-testid="settings">
	<TopBar title="Settings" href={data.signedIn ? '/me' : '/'} />
	<div class="pad">
		<h3 class="sh">Notifications</h3>
		<form class="grp" data-testid="prefs" onsubmit={(e) => e.preventDefault()}>
			{#each TOGGLES as [k, label] (k)}
				<label class="lrow tgr">
					<span class="lm sm">{label}</span>
					<input type="checkbox" class="tg" name={k} checked={!!prefs[k]} disabled={!data.signedIn} onchange={(e) => setPref(k, e.currentTarget.checked)} />
				</label>
			{/each}
		</form>
		<h3 class="sh">Account</h3>
		<div class="grp">
			<button class="lrow wr" type="button" onclick={() => data.signedIn && (blockedOpen = true)} data-testid="blocked">
				<span class="lm sm">Blocked people</span><span class="mu sm">{data.blocked.length}</span>
			</button>
			{#if data.signedIn}
				<button class="lrow wr" type="button" onclick={signOutNow}><span class="lm sm">Sign out</span></button>
				<button class="lrow wr dg" type="button" onclick={() => (delOpen = true)}><span class="lm sm">Delete account</span></button>
			{/if}
		</div>
		<h3 class="sh">About</h3>
		<div class="grp" data-testid="about">
			<a class="lrow wr" href={resolve('/privacy')}><span class="lm sm">Privacy Policy</span></a>
			<a class="lrow wr" href={resolve('/terms')}><span class="lm sm">Terms of Service</span></a>
		</div>
	</div>
</div>

<Sheet
	bind:open={blockedOpen}
	title="Blocked people"
	sub={data.blocked.length ? "They can't see your postups or ask to join, and you won't see theirs." : 'Block anyone from the ⋯ menu on their postup or profile.'}
	testid="blocked-sheet"
>
	{#each data.blocked as b (b.id)}
		<div class="lrow wr">
			<span class="lm sm">{b.name || b.username}</span>
			<button class="pill" type="button" onclick={() => unblock(b.id)}>Unblock</button>
		</div>
	{/each}
	<button class="tx" type="button" onclick={() => (blockedOpen = false)}>Done</button>
</Sheet>
<Sheet bind:open={delOpen} title="Delete your account?" sub="Your profile, postups and projects will be removed. This can't be undone." testid="delete-sheet">
	<form data-testid="delete-form" onsubmit={removeAccount}>
		<button class="btn danger" style="width:100%" disabled={busy}>Delete account</button>
	</form>
	<button class="tx" type="button" onclick={() => (delOpen = false)}>Cancel</button>
</Sheet>
