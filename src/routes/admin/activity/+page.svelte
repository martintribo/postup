<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { AdminActivity } from '$lib/contracts';

	let { data } = $props();
	const a = $derived(data.activity as AdminActivity);
	let refreshing = $state(false);

	const ROWS = [
		['signups', 'Signups'],
		['postups', 'Postups'],
		['projects', 'Projects'],
		['updates', 'Updates'],
		['reports', 'Reports']
	] as const;

	const KIND_LABEL: Record<string, string> = {
		signup: 'Signup',
		postup: 'Postup',
		project: 'Project',
		update: 'Update',
		report: 'Report'
	};
	const SURGE_LABEL: Record<string, string> = {
		signups: 'Signup surge',
		posts: 'Posting surge',
		'user-writes': 'One account writing fast',
		views: 'Views spike'
	};

	function ago(at: string): string {
		const s = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 1000));
		if (s < 60) return `${s}s ago`;
		if (s < 3600) return `${Math.round(s / 60)}m ago`;
		if (s < 86400) return `${Math.round(s / 3600)}h ago`;
		return `${Math.round(s / 86400)}d ago`;
	}

	const peak = $derived(Math.max(1, ...a.views.daily.map((d) => d.count)));
	const dayLabel = (day: string) =>
		new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, {
			weekday: 'narrow',
			timeZone: 'UTC'
		});

	async function refresh() {
		refreshing = true;
		try {
			await invalidateAll();
		} finally {
			refreshing = false;
		}
	}
</script>

<main class="act" data-testid="admin-activity">
	<header>
		<h1>Activity</h1>
		<button type="button" onclick={refresh} disabled={refreshing}
			>{refreshing ? 'Refreshing…' : 'Refresh'}</button
		>
	</header>
	<p class="mu">
		Alerts are {a.alertsOn ? 'on' : 'off (no NTFY_TOPIC)'}. Pushes only say what kind of thing
		happened and how many; the details are here.
	</p>

	<section id="counts">
		<h2>Counts</h2>
		<table>
			<thead><tr><th></th><th>1 hour</th><th>24 hours</th><th>7 days</th></tr></thead>
			<tbody>
				{#each ROWS as [key, label] (key)}
					<tr>
						<th scope="row">{label}</th>
						<td>{a.counts.hour[key]}</td>
						<td>{a.counts.day[key]}</td>
						<td>{a.counts.week[key]}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>

	<section id="mcp">
		<h2>MCP calls (7 days)</h2>
		{#if a.mcp.length === 0}
			<p class="mu">No MCP calls yet.</p>
		{:else}
			<ul class="plain">
				{#each a.mcp as m, i (i)}
					<li><span>{m.label}</span><span class="mu">{m.calls} calls · last {m.lastDay}</span></li>
				{/each}
			</ul>
		{/if}
	</section>

	<section id="views">
		<h2>Views</h2>
		<div class="tiles">
			<div><b>{a.views.hour}</b><span class="mu sm">1 hour</span></div>
			<div><b>{a.views.day}</b><span class="mu sm">24 hours</span></div>
			<div><b>{a.views.week}</b><span class="mu sm">7 days</span></div>
		</div>
		<div class="bars" role="img" aria-label="Page views per day, last 14 days">
			{#each a.views.daily as d (d.day)}
				<div class="bar" title={`${d.day}: ${d.count}`}>
					<span class="fill" style:height={`${Math.round((d.count / peak) * 100)}%`}></span>
					<span class="lbl">{dayLabel(d.day)}</span>
				</div>
			{/each}
		</div>
		<h3>Top pages, 7 days</h3>
		{#if a.views.top.length === 0}
			<p class="mu">No views counted yet.</p>
		{:else}
			<ol class="plain top">
				{#each a.views.top as v (v.path)}
					<li><code>{v.path}</code><span class="mu">{v.count}</span></li>
				{/each}
			</ol>
		{/if}
		<p class="mu sm">
			Counted per page and day, with no cookies and nothing about the visitor. Bots, the API and
			admin pages are not counted. Spike alert: {a.views.alertPerHour
				? `above ${a.views.alertPerHour} views an hour`
				: 'off'}.
		</p>
	</section>

	<section id="reports">
		<h2>Reports</h2>
		<p>
			{a.openReports} open.
			<a href={resolve('/admin/reports')}>Review reports</a>
		</p>
		<p data-testid="admin-drafts">
			{a.draftsWaiting} agent {a.draftsWaiting === 1 ? 'draft' : 'drafts'} waiting for review.
			<a href={resolve('/drafts')}>Your drafts</a>
		</p>
	</section>

	<section id="surges">
		<h2>Urgent alerts</h2>
		<ul class="plain">
			{#each a.surges as s (s.kind)}
				<li>
					<span>{SURGE_LABEL[s.kind]}</span>
					<span class="mu">{s.lastSentAt ? `last sent ${ago(s.lastSentAt)}` : 'never sent'}</span>
				</li>
			{/each}
		</ul>
		<p class="mu sm">
			Thresholds: more than {a.thresholds.signupsPerHour} signups or {a.thresholds.postsPerHour} posts
			an hour; {a.thresholds.userWrites10Min} posts by one account in 10 minutes. Each goes out at most
			once an hour.
		</p>
	</section>

	<section id="fast">
		<h2>Fast-writing accounts (7 days)</h2>
		{#if a.fast.length === 0}
			<p class="mu">None reached {a.thresholds.userWrites10Min} posts in 10 minutes.</p>
		{:else}
			<ul class="plain">
				{#each a.fast as f (f.username)}
					<li>
						<a href={resolve('/u/[username]', { username: f.username })}>@{f.username}</a>
						<span class="mu">{f.most} in 10 min · {ago(f.lastAt)}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section id="recent">
		<h2>Recent (7 days)</h2>
		{#if a.recent.length === 0}
			<p class="mu">Nothing yet.</p>
		{:else}
			<ul class="events">
				{#each a.recent as e, i (i)}
					<li data-kind={e.kind}>
						<div class="top">
							<span class="kind">{KIND_LABEL[e.kind]}</span>
							<span class="mu sm">{ago(e.at)}</span>
						</div>
						<div class="what">
							{#if e.username}<b>@{e.username}</b>{/if}
							{#if e.text}<span>{e.text}</span>{/if}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href is built on the server from a fixed set of app paths -->
							{#if e.href}<a href={e.href}>open</a>{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</main>

<style>
	.act {
		max-width: 640px;
		margin: 0 auto;
		padding: 16px;
		font-family: var(--pu-font);
		line-height: 1.4;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	h1 {
		margin: 0;
		font-size: 1.5rem;
	}
	h2 {
		font-size: 1.05rem;
		margin: 0 0 8px;
	}
	section {
		margin-top: 20px;
		scroll-margin-top: 12px;
	}
	section:target {
		outline: 2px solid var(--pu-accent, currentColor);
		outline-offset: 6px;
		border-radius: 4px;
	}
	button {
		min-height: 40px;
		padding: 0 14px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 8px 6px;
		border-top: 1px solid var(--pu-border);
		text-align: right;
	}
	thead th {
		border-top: 0;
		font-weight: 600;
		font-size: 0.85rem;
	}
	th[scope='row'] {
		text-align: left;
		font-weight: 500;
	}
	.plain,
	.events {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.plain li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 12px;
		padding: 8px 0;
		border-top: 1px solid var(--pu-border);
	}
	.events li {
		padding: 10px 0;
		border-top: 1px solid var(--pu-border);
	}
	.top {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.kind {
		font-size: 0.8rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.what {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 8px;
		overflow-wrap: anywhere;
	}
	.mu {
		color: var(--pu-muted);
	}
	h3 {
		font-size: 0.95rem;
		margin: 14px 0 6px;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
	}
	.tiles div {
		display: flex;
		flex-direction: column;
		padding: 10px;
		border: 1px solid var(--pu-border);
		border-radius: 8px;
	}
	.tiles b {
		font-size: 1.35rem;
		font-variant-numeric: tabular-nums;
	}
	.bars {
		display: grid;
		grid-template-columns: repeat(14, 1fr);
		gap: 3px;
		height: 96px;
		margin-top: 12px;
		align-items: end;
	}
	.bar {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
		height: 100%;
		min-width: 0;
	}
	.fill {
		display: block;
		width: 100%;
		min-height: 2px;
		background: var(--pu-accent, currentColor);
		border-radius: 3px 3px 0 0;
	}
	.lbl {
		font-size: 0.7rem;
		color: var(--pu-muted);
		line-height: 1.4;
	}
	.top code {
		overflow-wrap: anywhere;
		font-size: 0.85rem;
	}
	.sm {
		font-size: 0.85rem;
	}
	a {
		min-height: 24px;
	}
</style>
