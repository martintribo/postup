<script lang="ts">
	/**
	 * A project update shaped like a tweet: project and date, the post text, 1–4 pictures or
	 * videos (tap a picture to see it large; videos play inline, muted), and "Read more" for the
	 * article. Media boxes reserve their space from width/height, so nothing shifts as they load.
	 * "Read more" is a <details>, so it works before hydration too.
	 */
	import { SvelteSet } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import type { UpdateCardView } from '$lib/contracts';
	import { renderArticle } from '$lib/markdown-lite';
	import Icon from './Icon.svelte';

	let {
		u,
		showProject = true,
		placeName = null,
		placeId = null,
		compact = false,
		eager = false,
		onremove
	}: {
		u: UpdateCardView;
		showProject?: boolean;
		/** Feeds like home: at most two pictures (the first, or a 2-up); "Read more" still opens the rest. */
		compact?: boolean;
		/** Load the first picture right away (the first card above the fold); the rest stay lazy. */
		eager?: boolean;
		placeName?: string | null;
		placeId?: number | null;
		/** Drafts review: show a remove button on each media item. */
		onremove?: (index: number) => void;
	} = $props();

	const LIMIT = 280;
	const chars = $derived([...u.text]);
	const long = $derived(chars.length > LIMIT);
	const shortText = $derived.by(() => {
		if (!long) return u.text;
		const cut = chars.slice(0, LIMIT).join('');
		const space = cut.lastIndexOf(' ');
		return (space > LIMIT * 0.6 ? cut.slice(0, space) : cut).trimEnd() + '…';
	});
	const restText = $derived(long ? u.text : '');
	const lead = $derived(u.pitch && !u.text.startsWith(u.pitch) ? u.pitch : null);
	const body = $derived(u.text || (lead ? '' : u.title || ''));
	const hasMore = $derived(!!u.article || long);
	/** Files that failed to load drop out of the grid, so a broken link never leaves an empty box. */
	const failed = new SvelteSet<string>();
	const shown = $derived(
		u.media
			.map((m, i) => ({ m, i }))
			.filter((x) => !failed.has(x.m.url))
			.slice(0, compact ? 2 : 4)
	);
	const n = $derived(shown.length);
	const images = $derived(shown.filter((x) => x.m.kind === 'image'));

	function ratio(w?: number | null, h?: number | null) {
		if (!w || !h) return 16 / 9;
		return Math.min(2, Math.max(0.8, w / h));
	}
	const single = $derived(n === 1 ? ratio(shown[0].m.width, shown[0].m.height) : 16 / 9);

	let open = $state<number | null>(null);
	let expanded = $state(false);
	const current = $derived(open === null ? null : u.media[open]);
	function show(e: MouseEvent, i: number) {
		e.preventDefault();
		open = i;
	}
	function step(d: number) {
		if (open === null || images.length < 2) return;
		const at = images.findIndex((x) => x.i === open);
		open = images[(at + d + images.length) % images.length].i;
	}
	function key(e: KeyboardEvent) {
		if (open === null) return;
		if (e.key === 'Escape') open = null;
		else if (e.key === 'ArrowRight') step(1);
		else if (e.key === 'ArrowLeft') step(-1);
	}
</script>

<svelte:window onkeydown={key} />

<article class="uc" data-testid="update-card" data-update-id={u.id}>
	{#if showProject}
		<a class="uch" href={resolve('/projects/[id]', { id: String(u.projectId) })}>
			{#if u.projectIcon}<img
					class="uci"
					src={u.projectIcon}
					alt=""
					width="40"
					height="40"
					loading="lazy"
				/>{:else}<span class="uci ph"><Icon name="folder" size={18} /></span>{/if}
			<span class="ucn"><b>{u.projectName}</b><span class="ucw">{u.when}</span></span>
		</a>
	{:else}
		<div class="ucw solo">
			{u.when}{#if placeName}
				· at {#if placeId}<a class="cl" href={resolve('/places/[id]', { id: String(placeId) })}
						>{placeName}</a
					>{:else}{placeName}{/if}{/if}
		</div>
	{/if}

	{#if lead}<p class="ucl">{lead}</p>{/if}
	{#if body}<p class="uct" data-testid="update-text">
			{expanded && long ? restText : shortText}
		</p>{/if}

	{#if n}
		<div class="ucm n{n}" class:compact style:aspect-ratio={n === 1 ? single : 16 / 9} data-testid="update-media">
			{#each shown as { m, i } (m.url)}
				<div class="ucb">
					{#if m.kind === 'video'}
						<video
							src={m.url}
							poster={m.poster ?? undefined}
							controls
							muted
							playsinline
							preload={m.poster ? "none" : "metadata"}
							width={m.width ?? undefined}
							height={m.height ?? undefined}
							aria-label={m.alt ?? 'Video'}
							onerror={() => failed.add(m.url)}
							data-testid="update-video"
						></video>
					{:else}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a media file on our storage, not an app route -->
						<a
							href={m.url}
							onclick={(e) => show(e, i)}
							aria-label={m.alt ? `View picture: ${m.alt}` : 'View picture'}
						>
							<img
								src={m.url}
								alt={m.alt ?? ''}
								width={m.width ?? undefined}
								height={m.height ?? undefined}
								loading={eager && i === shown[0]?.i ? 'eager' : 'lazy'}
								fetchpriority={eager && i === shown[0]?.i ? 'high' : undefined}
								decoding="async"
								onerror={() => failed.add(m.url)}
								data-testid="update-image"
							/>
						</a>
					{/if}
					{#if onremove}<button
							type="button"
							class="ucx"
							aria-label="Remove this {m.kind === 'video' ? 'video' : 'picture'}"
							data-testid="remove-media"
							onclick={() => onremove(i)}><Icon name="x" size={16} /></button
						>{/if}
				</div>
			{/each}
		</div>
	{/if}

	{#if hasMore}
		<details
			class="ucmore"
			data-testid="read-more"
			ontoggle={(e) => (expanded = (e.currentTarget as HTMLDetailsElement).open)}
		>
			<summary><span class="more">Read more</span><span class="less">Show less</span></summary>
			{#if u.article}
				<div class="uca" data-testid="update-article">
					{#if u.title}<h3>{u.title}</h3>{/if}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- renderArticle escapes all text and only emits a fixed tag set (markdown-lite.ts) -->
					{@html renderArticle(u.article)}
				</div>
			{/if}
		</details>
	{/if}
</article>

{#if current}
	<div class="lb" role="dialog" aria-modal="true" aria-label="Picture" data-testid="lightbox">
		<button type="button" class="lbbg" aria-label="Close" onclick={() => (open = null)}></button>
		<img src={current.url} alt={current.alt ?? ''} />
		<button type="button" class="lbx" aria-label="Close" onclick={() => (open = null)}
			><Icon name="x" size={22} /></button
		>
		{#if images.length > 1}
			<button type="button" class="lbn prev" aria-label="Previous picture" onclick={() => step(-1)}
				><Icon name="chev" size={22} /></button
			>
			<button type="button" class="lbn next" aria-label="Next picture" onclick={() => step(1)}
				><Icon name="chev" size={22} /></button
			>
		{/if}
	</div>
{/if}

<style>
	.uc {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 14px;
		background: var(--pu-surface, #fff);
		color: var(--pu-text, #161615);
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 16px;
		min-width: 0;
		width: 100%;
		max-width: 680px;
	}
	:global([data-theme='night']) .uc {
		background: rgba(255, 255, 255, 0.04);
		border-color: rgba(255, 255, 255, 0.1);
	}
	.uch {
		display: flex;
		align-items: center;
		gap: 10px;
		color: inherit;
		text-decoration: none;
		min-width: 0;
	}
	.uci {
		width: 40px;
		height: 40px;
		border-radius: 12px;
		object-fit: cover;
		flex: none;
	}
	.uci.ph {
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--brand-05, #eef8f3);
		color: var(--brand-7, #0b8553);
	}
	.ucn {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.25;
	}
	.ucn b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.ucw {
		color: var(--pu-muted, #6b6b67);
		font-size: 0.85rem;
	}
	.ucl {
		margin: 0;
		font-weight: 700;
		line-height: 1.3;
	}
	.uct {
		margin: 0;
		white-space: pre-line;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}
	.ucm {
		display: grid;
		gap: 2px;
		width: 100%;
		border-radius: 14px;
		overflow: hidden;
		background: var(--pu-surface-2, #efefec);
		border: 1px solid var(--pu-border, #e3e3df);
	}
	:global([data-theme='night']) .ucm {
		border-color: rgba(255, 255, 255, 0.08);
		background: #0f1116;
	}
	/* Feeds: keep a tall picture or video from filling the screen. */
	.ucm.compact {
		max-height: 340px;
	}
	.ucm.n2 {
		grid-template-columns: 1fr 1fr;
	}
	.ucm.n3 {
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1fr 1fr;
	}
	.ucm.n3 .ucb:first-child {
		grid-row: 1 / 3;
	}
	.ucm.n4 {
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1fr 1fr;
	}
	.ucb {
		position: relative;
		min-width: 0;
		min-height: 0;
		overflow: hidden;
	}
	.ucb a {
		display: block;
		width: 100%;
		height: 100%;
	}
	.ucb img,
	.ucb video {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.ucb video {
		background: #000;
	}
	.ucm.n1 .ucb video {
		object-fit: contain;
	}
	.ucx {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		border: 0;
		background: rgba(0, 0, 0, 0.65);
		color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
	}
	.ucmore summary {
		cursor: pointer;
		color: var(--pu-accent, #0f9d63);
		font-weight: 700;
		list-style: none;
		min-height: 32px;
		display: flex;
		align-items: center;
	}
	.ucmore summary::-webkit-details-marker {
		display: none;
	}
	.ucmore .less,
	.ucmore[open] .more {
		display: none;
	}
	.ucmore[open] .less {
		display: inline;
	}
	.ucmore[open] summary {
		order: 2;
	}
	.ucmore[open] {
		display: flex;
		flex-direction: column;
	}
	.uca {
		line-height: 1.55;
		overflow-wrap: anywhere;
	}
	.uca :global(h3),
	.uca :global(h4),
	.uca :global(h5) {
		margin: 0.6em 0 0.3em;
		font-size: 1.05rem;
	}
	.uca :global(p),
	.uca :global(ul),
	.uca :global(ol) {
		margin: 0 0 0.75em;
	}
	.uca :global(ul),
	.uca :global(ol) {
		padding-left: 1.2em;
	}
	.uca :global(ul) {
		list-style: disc;
	}
	.uca :global(ol) {
		list-style: decimal;
	}
	.uca :global(a) {
		color: var(--pu-accent, #0f9d63);
	}
	.solo {
		margin-bottom: -2px;
	}
	.lb {
		position: fixed;
		inset: 0;
		z-index: 1000;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px);
	}
	.lbbg {
		position: absolute;
		inset: 0;
		border: 0;
		background: rgba(0, 0, 0, 0.92);
		cursor: zoom-out;
	}
	.lb img {
		position: relative;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		pointer-events: none;
	}
	.lbx,
	.lbn {
		position: absolute;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: 0;
		background: rgba(255, 255, 255, 0.14);
		color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
	}
	.lbx {
		top: calc(12px + env(safe-area-inset-top, 0px));
		right: 12px;
	}
	.lbn {
		top: 50%;
		transform: translateY(-50%);
	}
	.lbn.prev {
		left: 12px;
	}
	.lbn.prev :global(svg) {
		transform: rotate(180deg);
	}
	.lbn.next {
		right: 12px;
	}
</style>
