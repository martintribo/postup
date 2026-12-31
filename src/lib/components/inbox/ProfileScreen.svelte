<script lang="ts">
	import UpdateCard from '$lib/components/ui/UpdateCard.svelte';
	import ProjectThumb from '$lib/components/ui/ProjectThumb.svelte';
	/** Mockups #profile and #me. Live card, bio, follow or edit, cafes, projects, past postups. */
	import { invalidateAll } from '$app/navigation';
	import type { PublicProfile } from '$lib/contracts';
	import { ApiError, saveProfile, setFollow } from '$lib/api/client';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import Av from '$lib/components/ui/Av.svelte';
	import Sheet from '$lib/components/sheets/Sheet.svelte';
	import ShareSheet from '$lib/components/sheets/ShareSheet.svelte';
	import BlockSheet from '$lib/components/sheets/BlockSheet.svelte';
	import { askSignIn } from '$lib/signin.svelte';
	import { clock } from '$lib/time';

	let {
		profile,
		isMe,
		requests = 0,
		signedIn,
		following
	}: {
		profile: PublicProfile;
		isMe: boolean;
		requests?: number;
		signedIn: boolean;
		following: boolean;
	} = $props();

	const first = $derived(profile.name.split(' ')[0]);
	let moreOpen = $state(false);
	let shareOpen = $state(false);
	let blockOpen = $state(false);
	let editOpen = $state(false);
	let busy = $state(false);
	let err = $state('');
	let name = $state('');
	let bio = $state('');
	let now = $state(Date.now());
	const since = $derived(
		profile.since
			? new Date(profile.since).toLocaleDateString('en-US', {
					month: 'short',
					...(new Date(profile.since).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {})
				})
			: null
	);
	const day = (iso: string) => {
		const d = new Date(iso);
		const days = Math.floor((now - d.getTime()) / 86400e3);
		if (days < 1) return 'Today';
		if (days < 2) return 'Yesterday';
		if (days < 7) return d.toLocaleDateString('en-US', { weekday: 'short' });
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	};
	const updated = (iso: string) => {
		const d = day(iso);
		return `Updated ${d === 'Today' || d === 'Yesterday' ? d.toLowerCase() : d}`;
	};
	const ring = $derived.by(() => {
		if (!profile.live) return { p: 0, t: '' };
		const total = new Date(profile.live.endsAt).getTime() - new Date(profile.live.startTime).getTime();
		const left = Math.max(0, new Date(profile.live.endsAt).getTime() - now);
		const m = Math.round(left / 60000);
		return { p: total > 0 ? left / total : 0, t: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` };
	});

	function openEdit() {
		name = profile.name;
		bio = profile.bio ?? '';
		err = '';
		editOpen = true;
	}

	async function follow() {
		if (!signedIn) {
			askSignIn({ title: `Follow ${first}`, sub: 'Sign in to follow along.', next: `/u/${profile.username}` });
			return;
		}
		busy = true;
		try {
			await setFollow({ targetType: 'user', targetId: profile.id, on: !following });
			await invalidateAll();
		} finally {
			busy = false;
		}
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		err = '';
		busy = true;
		try {
			await saveProfile({ displayName: name, bio });
			editOpen = false;
			await invalidateAll();
		} catch (caught) {
			err = caught instanceof ApiError ? caught.message : 'Could not save';
		} finally {
			busy = false;
		}
	}
</script>

<div class={['acctscr', { 'scr-profile': !isMe, 'scr-me': isMe }]} data-testid={isMe ? 'me' : 'profile'}>
	<TopBar>
		{#snippet right()}
			{#if isMe}<a class="ib" href="/settings" aria-label="Settings" data-testid="settings-link"><Icon name="settings" size={20} /></a>
			{:else}<button class="ib" onclick={() => (moreOpen = true)} aria-label="More" data-testid="more"><Icon name="more" size={20} /></button>{/if}
		{/snippet}
	</TopBar>
	<div class="pad prof">
		{#if profile.live}
			<a class="card livec sm2c" href="/postups/{profile.live.id}" data-testid="profile-live">
				{#if isMe}<div class="ring sm" style="--p:{ring.p.toFixed(2)}"><b>{ring.t}</b></div>{:else}<span class="dot"></span>{/if}
				<div class="lm">
					<b>{isMe ? `You're live at ${profile.live.cafe}` : `Live at ${profile.live.cafe}`}</b>
					<span class="mu sm">Till {clock(profile.live.endsAt)}{#if isMe && requests} · {requests} {requests === 1 ? 'request' : 'requests'}{:else if profile.live.project} · {profile.live.project}{/if}</span>
				</div>
			</a>
		{/if}
		<div class="phd">
			<Av name={profile.name} src={profile.avatarUrl} size={88} />
			<h1>{first}</h1>
			{#if profile.bio}<p class="mu">{profile.bio}</p>{/if}
			<p class="mu sm">{profile.postCount} {profile.postCount === 1 ? 'postup' : 'postups'}{#if since} · since {since}{/if}</p>
			{#if isMe}
				<button class="btn sec" onclick={openEdit} data-testid="edit-profile"><Icon name="edit" size={16} /> Edit profile</button>
			{:else}
				<button class="btn" class:sec={following} disabled={busy} onclick={follow} data-testid="follow">{following ? 'Following' : 'Follow'} {#if !signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button>
			{/if}
		</div>
		{#if profile.cafes.length}
			<h3 class="sh">Regular cafes</h3>
			<div class="chips">{#each profile.cafes as c (c.id)}<a class="chip" href="/places/{c.id}">{c.name}</a>{/each}</div>
		{/if}
		{#if profile.projects.length}
			<h3 class="sh">Projects</h3>
			<div class="grp">
				{#each profile.projects as pr (pr.id)}
					<a class="lrow" href="/projects/{pr.id}" data-testid="profile-project"><ProjectThumb src={pr.cover} alt={pr.coverAlt} size={48} /><div class="lm"><b class="sm">{pr.name}</b>{#if pr.short}<span class="l2 one">{pr.short}</span>{/if}<span class="l2">{updated(pr.updatedAt)}</span></div></a>
				{/each}
			</div>
		{/if}
		{#if profile.updates?.length}
			<h3 class="sh">Recent updates</h3>
			<div class="pupd" data-testid="profile-updates">
				{#each profile.updates as u (u.id)}<UpdateCard {u} />{/each}
			</div>
		{/if}
		{#if profile.posts.length}
			<h3 class="sh">Past postups</h3>
			<div class="grp">
				{#each profile.posts.slice(0, 8) as po (po.id)}
					<a class="lrow" href={po.placeId ? `/places/${po.placeId}` : `/postups/${po.id}`}><span class="ci sm"><Icon name="coffee" size={16} /></span><div class="lm"><b class="sm">{po.activity}</b><span class="l2">{po.where} · {day(po.at)}</span></div></a>
				{/each}
			</div>
		{:else if isMe}
			<a class="btn" href="/post">Post up</a>
		{/if}
	</div>
</div>

<Sheet bind:open={moreOpen} title={first} testid="more-sheet">
	<button class="lrow wr" onclick={() => { moreOpen = false; shareOpen = true; }}><span class="ixi"><Icon name="share" size={18} /></span><span class="lm">Share</span></button>
	{#if signedIn}
		<a class="lrow wr dg" href="/report?type=user&id={profile.id}&uid={profile.id}&back={encodeURIComponent(`/u/${profile.username}`)}"><span class="ixi"><Icon name="flag" size={18} /></span><span class="lm">Report</span></a>
		<button class="lrow wr dg" onclick={() => { moreOpen = false; blockOpen = true; }}><span class="ixi"><Icon name="ban" size={18} /></span><span class="lm">Block {first}</span></button>
	{/if}
	<button class="tx" onclick={() => (moreOpen = false)}>Cancel</button>
</Sheet>
<ShareSheet bind:open={shareOpen} path="/u/{profile.username}" text="{first} on PostUp" />
<BlockSheet bind:open={blockOpen} userId={profile.id} name={profile.name} />
{#if isMe}
	<Sheet bind:open={editOpen} title="Edit profile" testid="edit-sheet">
		<form class="form" onsubmit={save}>
			<label for="ep-name">Name</label>
			<input id="ep-name" class="in" name="displayName" bind:value={name} maxlength="50" />
			<label for="ep-bio">About you</label>
			<textarea id="ep-bio" class="in" name="bio" rows="3" maxlength="300" placeholder="What you're building, when you're usually out" bind:value={bio}></textarea>
			{#if err}<p class="err" role="alert">{err}</p>{/if}
			<button class="btn" disabled={busy}>Save</button>
		</form>
		<button class="tx" onclick={() => (editOpen = false)}>Cancel</button>
	</Sheet>
{/if}

<style>
	.one {
		display: -webkit-box;
		-webkit-line-clamp: 1;
		line-clamp: 1;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.pupd { display: flex; flex-direction: column; gap: 12px; }
</style>
