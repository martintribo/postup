<script lang="ts">
	import { onMount } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import Av from '$lib/components/ui/Av.svelte';
	import UpdateCard from '$lib/components/ui/UpdateCard.svelte';
	import { page } from '$app/state';
	import { clock } from '$lib/time';
	import ShareSheet from '$lib/components/sheets/ShareSheet.svelte';
	import { askSignIn } from '$lib/signin.svelte';
	import { setProjectFollow } from '$lib/projects/api';
	let shareOpen = $state(false);
	// The server HTML includes the header. A click before hydration never reaches
	// this handler, so the share control appears only after the page is mounted.
	let shareReady = $state(false);
	onMount(() => {
		shareReady = true;
	});
	let { data } = $props();
	const p = $derived(data.project);
	const first = $derived(p.owner?.split(' ')[0] ?? '');
	const KIND: Record<string, string> = { software: 'Code', code: 'Code', game: 'Game', art: 'Art', hardware: 'Hardware', writing: 'Writing', other: 'Project' };
	async function toggleFollow() {
		if (!data.signedIn) {
			const next = data.landing ? `/projects/${p.id}?s=1&follow=1` : `/projects/${p.id}`;
			askSignIn({ title: `Follow ${p.name}`, sub: 'Sign in to follow along.', next });
			return;
		}
		await setProjectFollow(p.id, !data.following);
		await invalidateAll();
	}
	const postups = $derived(`${data.stats.total} ${data.stats.total === 1 ? 'postup' : 'postups'}`);
	const previewImage = $derived(p.cover ? new URL(p.cover, page.url.origin).href : '');
	// A cover that fails to load leaves the plain header instead of a broken image.
	let coverFailed = $state(false);
	const cover = $derived(coverFailed ? null : p.cover);
</script>

<svelte:head>
	{#if previewImage}
		<meta property="og:image" content={previewImage} />
		<meta name="twitter:image" content={previewImage} />
		<meta name="twitter:card" content="summary_large_image" />
	{/if}
</svelte:head>

{#if data.landing}
<div class="scr-invite-project" data-testid="invite-project">
	<header class="nb"><span class="ib"></span><b class="brand2"><Icon name="coffee" size={16} /> postup</b><span class="nr"></span></header>
	<div class="pad done inv">
		{#if cover}<img class="invimg" src={cover} alt={p.coverAlt ?? ''} onerror={() => (coverFailed = true)} />{/if}
		{#if p.owner}<div class="pair"><Av name={p.owner} src={p.ownerAvatar} size={56} /></div>{/if}
		<h1>{first ? `${first} is building ${p.name}` : p.name}</h1>
		<p class="mu">{first ? `See updates, follow, or join ${first}'s next postup.` : 'See updates, follow, or join the next postup.'}</p>
		<a class="btn" href="/projects/{p.id}" data-testid="see-updates">See updates</a>
		<button class="btn sec" type="button" onclick={toggleFollow} data-testid="follow">{data.following ? 'Following' : 'Follow'} {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button>
		{#if data.liveId}<a class="lnk sm" href="/postups/{data.liveId}">Live now · join them</a>{/if}
		{#if p.ownerUsername}<a class="lnk sm" href="/u/{p.ownerUsername}" data-testid="next-postup">Next postup{#if data.stats.weekCafe}: weekdays at {data.stats.weekCafe}{/if}</a>{/if}
		<p class="mu sm">PostUp shows who's working from cafes nearby, so you can join them or post up yourself.</p>
	</div>
</div>
{:else}
<div class="scr-project" data-testid="project-page">
	<div class={['hero-img sm', { nocover: !cover }]}>
		{#if cover}<img src={cover} alt={p.coverAlt ?? ''} fetchpriority="high" onerror={() => (coverFailed = true)} data-testid="project-cover" />{/if}
		<div class="hg"></div>
		<TopBar clear href="/projects">
			{#snippet right()}{#if shareReady}<button class="ib fl" onclick={() => (shareOpen = true)} aria-label="Share" data-testid="share"><Icon name="share" size={20} /></button>{/if}<a class="ib fl" href="/projects/new" aria-label="New"><Icon name="plus" size={20} /></a>{/snippet}
		</TopBar>
		<div class="hi-t">
			<span class="tag lt">{KIND[p.type ?? ''] ?? 'Project'}</span>
			<h1>{p.name}</h1>
			<p>{#if p.owner}by <a class="cl" href="/u/{p.ownerUsername}">{p.owner}</a> · {/if}{postups}</p>
		</div>
	</div>

	<div class="pad">
		<div class="row2">
			{#if data.isOwner}
				<a class="btn sec" href="/projects/{p.id}/update" data-testid="update"><Icon name="edit" size={16} /> Update</a>
				<a class="btn sec" href="/projects/{p.id}/edit" data-testid="edit-project">Edit project</a>
			{:else}
				<button class="btn sec" type="button" onclick={toggleFollow} data-testid="follow-project"><Icon name="star" size={16} /> {data.following ? 'Following' : 'Follow'} {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button>
			{/if}
			<a class="btn" href="/projects/{p.id}/attach" data-testid="post-up"><Icon name="plus" size={16} /> Post up {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</a>
		</div>

		<aside class="pside">
			<div class="dcard">
				{#if p.owner}<div class="fh"><Av name={p.owner} src={p.ownerAvatar} size={44} /><div class="lm"><b>{p.owner}</b><span class="mu sm">Owner · {postups}</span></div></div>{/if}
				<p class="sm">{p.about}</p>
				<a class="btn" href="/projects/{p.id}/attach" data-testid="post-up-for-this"><Icon name="plus" size={18} /> Post up for this {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</a>
				{#if data.isOwner}
					<a class="btn sec" href="/projects/{p.id}/update" data-testid="update"><Icon name="edit" size={16} /> Post update</a>
					<a class="btn sec" href="/projects/{p.id}/edit">Edit project and cover</a>
				{:else}
					<button class="btn sec" type="button" onclick={toggleFollow}><Icon name="star" size={16} /> {data.following ? 'Following' : 'Follow'} {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</button>
				{/if}
			</div>
			<div class="dcard">
				<h3>This week</h3>
				{#if data.stats.week}
					<p class="mu sm"><span class="stk">{#each data.stats.who as w, i (i)}<Av name={w} size={22} />{/each}</span> {data.stats.week} {data.stats.week === 1 ? 'postup' : 'postups'}{#if data.stats.weekCafe} · {data.stats.weekCafe}{/if}</p>
				{:else}
					<p class="mu sm">Post up for {p.name} and it shows here.</p>
				{/if}
			</div>
		</aside>

		<p class="about-ph">{p.about}</p>

		{#if data.live.length}
			<div class="sp-h"><h2>Live</h2></div>
			{#each data.live as l (l.id)}
				<a class="lrow card" href="/postups/{l.id}">
					<Av name={l.who} src={l.avatarUrl} size={40} />
					<div class="lm"><b>{l.who}</b><div class="l2">{#if l.placeId}<span class="cl" role="link" tabindex="-1" onclick={(e) => { e.preventDefault(); e.stopPropagation(); goto(`/places/${l.placeId}`); }} onkeydown={() => {}}>{l.cafe}</span>{:else}{l.cafe}{/if} · till {clock(l.endsAt)}</div></div>
					<span class="ok sm"><span class="dot"></span> Live</span>
				</a>
			{/each}
		{/if}

		<div class="sp-h"><h2>Updates</h2></div>
		{#if data.updates.length}
			<div class="ucl-list" data-testid="project-updates">
				{#each data.updates as u (u.id)}
					<UpdateCard u={u.card} showProject={false} placeName={u.placeName} placeId={u.placeId} />
				{/each}
			</div>
		{:else if data.isOwner}
			<a class="lrow card" href="/projects/{p.id}/update"><span class="ci sm pj"><Icon name="edit" size={16} /></span><div class="lm"><b>Post your first update</b><div class="l2">A line and a photo is plenty.</div></div><Icon name="chev" size={18} class="mu" /></a>
		{:else}
			<p class="mu sm">Follow {p.name} to hear when {p.owner || 'the owner'} posts an update.</p>
		{/if}
	</div>
</div>
{#if shareReady}<ShareSheet bind:open={shareOpen} path="/projects/{p.id}?s=1" text={first ? `${first} is building ${p.name}` : p.name} />{/if}
{/if}

<style>
	.ucl-list { display: flex; flex-direction: column; gap: 12px; }
</style>
