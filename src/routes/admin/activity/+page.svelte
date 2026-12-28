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
		'user-writes': 'One account writing fast'
	};

	function ago(at: string): string {
		const s = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 1000));
		if (s < 60) return `${s}s ago`;
		if (s < 3600) return `${Math.round(s / 60)}m ago`;
		if (s < 86400) return `${Math.round(s / 3600)}h ago`;
		return `${Math.round(s / 86400)}d ago`;
	}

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

	<section id="reports">
		<h2>Reports</h2>
		<p>
			{a.openReports} open.
			<a href={resolve('/admin/reports')}>Review reports</a>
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
	.sm {
		font-size: 0.85rem;
	}
	a {
		min-height: 24px;
	}
</style>
