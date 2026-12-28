<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import TopBar from '$lib/components/ui/TopBar.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';
	import Welcome from '$lib/components/ui/Welcome.svelte';
	import ProjectCard from '$lib/components/ui/ProjectCard.svelte';
	import EmptyState from '$lib/components/ui/EmptyState.svelte';
	import { askSignIn } from '$lib/signin.svelte';
	import type { ProjectUpdateFeedItem } from '$lib/projects/types';

	let { data } = $props();
	const tab = $derived(data.tab);
	const featured = $derived(data.updates.filter((u, i) => i < 2 && u.image));
	const rows = $derived(data.updates.filter((u) => !featured.includes(u)));

	function meta(u: ProjectUpdateFeedItem) {
		return `${u.projectName} · ${u.owner ?? 'Someone'} · ${u.when} · ${u.followers} following`;
	}

	function setTab(next: 'updates' | 'browse') {
		const u = new URL(page.url);
		if (next === 'updates') {
			u.searchParams.delete('tab');
			u.searchParams.delete('f');
		} else {
			u.searchParams.set('tab', 'browse');
		}
		goto(`${u.pathname}${u.search}`, { noScroll: true, keepFocus: true });
	}

	function filterHref(f: 'all' | 'following' | 'mine') {
		const q = new URLSearchParams({ tab: 'browse' });
		if (f !== 'all') q.set('f', f);
		return `/projects?${q}`;
	}

	function filterClick(e: MouseEvent, f: 'all' | 'following' | 'mine') {
		if (f !== 'all' && !data.signedIn) {
			e.preventDefault();
			askSignIn({ next: filterHref(f), sub: 'Sign in to see your projects.' });
		}
	}
</script>

<div class="scr-projects" data-testid="projects-page">
	<TopBar title="Projects" back={false}>
		{#snippet right()}
			<a class="ib" href="/projects/new" aria-label="New project" data-testid="new-project">
				<Icon name="plus" size={22} />
				{#if !data.signedIn}<Icon name="lock" size={12} class="lk" />{/if}
			</a>
		{/snippet}
	</TopBar>
	<div class="pad pjs">
		<Welcome id="projects" icon="folder" cls="pwel" text="See what people are building. Follow along or post up to work on yours." />
		<div class="hero"><h1>Projects</h1><p class="mu">What people are building</p></div>
		<a class="btn newp" href="/projects/new" data-testid="new-project"><Icon name="plus" size={18} /> New project {#if !data.signedIn}<Icon name="lock" size={14} class="lk" />{/if}</a>
		<div class="ptabs" role="tablist">
			<button type="button" class:on={tab === 'updates'} role="tab" aria-selected={tab === 'updates'} onclick={() => setTab('updates')}>Updates</button>
			<button type="button" class:on={tab === 'browse'} role="tab" aria-selected={tab === 'browse'} data-testid="browse-tab" onclick={() => setTab('browse')}>Browse</button>
		</div>

		{#if tab === 'updates'}
			<div class="ptp updates-col" data-t="up" data-testid="projects-updates">
				<div class="psort"><span class="chip on">Top</span><span class="mu xs">Interesting and recent updates this week</span></div>
				{#if data.updates.length}
					{#each featured as u (u.id)}
						<a class="ucard" href="/projects/{u.projectId}" data-testid="update-card">
							<img class="ucimg" src={u.image} alt="" />
							<span class="lrow urow">
								{#if u.cover}<img class="uic" src={u.cover} alt="" />{:else}<span class="uic ph"><Icon name="folder" size={18} /></span>{/if}
								<span class="lm"><b>{u.pitch}</b><span class="xs mu">{meta(u)}</span></span>
							</span>
						</a>
					{/each}
					{#if rows.length}
						<div class="grp ups">
							{#each rows as u (u.id)}
								<a class="lrow urow" href="/projects/{u.projectId}" data-testid="update-row">
									{#if u.cover || u.image}<img class="uic" src={u.cover || u.image} alt="" />{:else}<span class="uic ph"><Icon name="folder" size={18} /></span>{/if}
									<span class="lm"><b>{u.pitch}</b><span class="xs mu">{meta(u)}</span></span>
								</a>
							{/each}
						</div>
					{/if}
				{:else}
					<EmptyState title="Share what changed" body="Post an update on a project and it shows up here." actionHref="/projects?tab=browse" actionLabel="Browse projects" />
				{/if}
			</div>
		{:else}
			<div class="ptp browse-col" data-t="br" data-testid="projects-browse">
				<div class="chips pchips" role="tablist">
					<a class="chip" class:on={data.filter === 'all'} href={filterHref('all')} role="tab" aria-selected={data.filter === 'all'} onclick={(e) => filterClick(e, 'all')}>Nearby</a>
					<a class="chip" class:on={data.filter === 'following'} href={filterHref('following')} role="tab" aria-selected={data.filter === 'following'} onclick={(e) => filterClick(e, 'following')}>Following</a>
					<a class="chip" class:on={data.filter === 'mine'} href={filterHref('mine')} role="tab" aria-selected={data.filter === 'mine'} onclick={(e) => filterClick(e, 'mine')}>Mine</a>
				</div>
				{#if data.cards.length}
					<div class="pgrid">
						{#each data.cards as c (c.id)}<ProjectCard {c} />{/each}
					</div>
				{:else if data.filter === 'following'}
					<EmptyState title="Follow a project to keep up with it" body="Open any project and tap Follow. Its updates and postups show up here." actionHref="/projects?tab=browse" actionLabel="See what people are building" />
				{:else}
					<EmptyState title="Building something? Share a project" body="Add what you're working on so people can follow along and join you." actionHref="/projects/new" actionLabel="New project" />
				{/if}
			</div>
		{/if}

		{#if !data.pending && data.signedIn}
			<a class="drafts-link" href="/drafts" data-testid="drafts-link"><Icon name="spark" size={14} /> Drafts &amp; agents</a>
		{/if}
		{#if data.pending}
			<a class="lrow card pgrid-note" href="/drafts" data-testid="drafts-card"><span class="ci sm pj"><Icon name="spark" size={16} /></span><div class="lm"><b>Drafts from your agent</b><div class="l2">{data.pending} waiting for review</div></div><Icon name="chev" size={18} class="mu" /></a>
		{/if}
	</div>
</div>

<style>
	.drafts-link { display: inline-flex; align-items: center; gap: 6px; margin-top: 12px; min-height: 32px; font-size: 0.9rem; color: var(--pu-muted, inherit); }
	.ptabs { display: flex; border: 1px solid var(--n100); border-radius: 999px; padding: 3px; gap: 3px; background: var(--n50); margin-bottom: 12px; }
	.ptabs button { flex: 1; padding: 8px 0; border-radius: 999px; font-weight: 700; font-size: 14px; color: var(--n500); background: none; border: 0; cursor: pointer; }
	.ptabs button.on { background: #fff; color: var(--n900); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
	.ptp { display: flex; flex-direction: column; gap: 12px; }
	.psort { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
	.ucard { display: block; background: #fff; border: 1px solid rgba(0, 0, 0, 0.07); border-radius: 16px; overflow: hidden; color: inherit; text-decoration: none; }
	.ucimg { display: block; width: 100%; aspect-ratio: 2 / 1; object-fit: cover; }
	.ucard .urow { padding: 10px 12px; }
	.uic { width: 48px; height: 48px; border-radius: 12px; object-fit: cover; flex: none; }
	.uic.ph { display: flex; align-items: center; justify-content: center; background: var(--brand-05); color: var(--brand-7); }
	.urow { align-items: center; }
	.urow b { font-size: 15px; line-height: 1.25; }
	@media (min-width: 1024px) {
		.ptabs { grid-column: 1 / 3; max-width: 360px; }
		.updates-col { grid-column: 1 / 3; width: 100%; max-width: 760px; }
		.browse-col, .pgrid-note { grid-column: 1 / 3; }
	}
</style>
