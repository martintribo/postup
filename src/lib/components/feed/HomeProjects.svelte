<script lang="ts">
	/**
	 * Home's "What people are building": one row per project that scrolls sideways. The project
	 * card comes first, then its newest updates as compact tweet cards, then "See all". Cards snap;
	 * on a phone each is about 85% wide so the next one peeks. Mouse users get arrow buttons on
	 * hover, keyboard users focus the row and use the arrow keys. The page's own vertical scroll is
	 * left alone. Only the first row's first picture loads eagerly.
	 */
	import { resolve } from '$app/paths';
	import type { HomeProject } from '$lib/contracts';
	import UpdateCard from '$lib/components/ui/UpdateCard.svelte';
	import Av from '$lib/components/ui/Av.svelte';
	import Icon from '$lib/components/ui/Icon.svelte';

	let { projects }: { projects: HomeProject[] } = $props();
	const KIND: Record<string, string> = { software: 'Code', code: 'Code', game: 'Game', art: 'Art', hardware: 'Hardware', writing: 'Writing', business: 'Business', activities: 'Activities', other: 'Project' };
	let failed = $state<Record<number, boolean>>({});
	/** Per row: can it scroll further left / right (for the arrow buttons). */
	let edges = $state<Record<number, { start: boolean; end: boolean }>>({});

	function measure(id: number, el: HTMLElement) {
		const start = el.scrollLeft <= 4;
		const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
		const was = edges[id];
		if (!was || was.start !== start || was.end !== end) edges = { ...edges, [id]: { start, end } };
	}
	/** One card's width plus the gap, so a step lands on the next snap point. */
	function step(el: HTMLElement) {
		const first = el.querySelector<HTMLElement>('.it');
		return first ? first.offsetWidth + 16 : el.clientWidth * 0.8;
	}
	function scrollRow(el: HTMLElement | null, dir: 1 | -1) {
		if (!el) return;
		const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
		el.scrollBy({ left: dir * step(el), behavior: reduce ? 'auto' : 'smooth' });
	}
	function key(e: KeyboardEvent) {
		if (e.target !== e.currentTarget) return;
		if (e.key === 'ArrowRight') scrollRow(e.currentTarget as HTMLElement, 1);
		else if (e.key === 'ArrowLeft') scrollRow(e.currentTarget as HTMLElement, -1);
		else return;
		e.preventDefault();
	}
	/** Watches a row's scroll position for the arrow buttons. */
	function track(el: HTMLElement, id: number) {
		const on = () => measure(id, el);
		on();
		el.addEventListener('scroll', on, { passive: true });
		const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(on) : null;
		ro?.observe(el);
		return {
			destroy() {
				el.removeEventListener('scroll', on);
				ro?.disconnect();
			}
		};
	}
	const rows: Record<number, HTMLElement | null> = {};
</script>

<div class="hps" data-testid="home-projects">
	{#each projects as p, i (p.id)}
		<section class="hr" data-testid="home-project" data-project-id={p.id} aria-label="{p.name} and its updates">
			<!-- A scrollable region must be focusable so keyboard users can scroll it with the arrow keys. -->
			<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
			<div
				class="row"
				tabindex="0"
				role="region"
				aria-label="{p.name}: scroll sideways for more updates"
				bind:this={rows[p.id]}
				use:track={p.id}
				onkeydown={key}
				data-testid="home-row"
			>
				<a class="it pj" href={resolve('/projects/[id]', { id: String(p.id) })} data-testid="home-project-card">
					{#if p.cover && !failed[p.id]}
						<img
							class="cov"
							src={p.cover.url}
							alt={p.cover.alt ?? ''}
							width={p.cover.width ?? 640}
							height={p.cover.height ?? 360}
							loading={i === 0 ? 'eager' : 'lazy'}
							fetchpriority={i === 0 ? 'high' : undefined}
							decoding="async"
							onerror={() => (failed = { ...failed, [p.id]: true })}
							data-testid="home-project-cover"
						/>
					{:else}
						<span class="cov ph" aria-hidden="true"><Icon name="folder" size={36} /></span>
					{/if}
					<div class="pt">
						<div class="nm"><b>{p.name}</b>{#if p.type}<span class="tag">{KIND[p.type] ?? p.type}</span>{/if}</div>
						{#if p.short}<p class="one">{p.short}</p>{/if}
						{#if p.about && p.about !== p.short}<p class="ab" data-testid="home-project-about">{p.about}</p>{/if}
						<div class="mt">{#if p.owner}<Av name={p.owner} src={p.ownerAvatar} size={20} />{/if}<span>{p.meta}</span></div>
					</div>
				</a>
				{#each p.cards as u, k (u.id)}
					<div class="it" data-testid="home-row-card">
						<UpdateCard {u} showProject={false} compact eager={i === 0 && k === 0 && (!p.cover || !!failed[p.id])} />
					</div>
				{/each}
				<a class="it more" href={resolve('/projects/[id]', { id: String(p.id) })} data-testid="home-row-more">
					<span class="mi"><Icon name="chev" size={22} /></span>
					<b>See all{p.updateCount > p.cards.length ? ` ${p.updateCount} updates` : ''}</b>
					<span class="mu sm">{p.name}</span>
				</a>
			</div>
			<button type="button" class="ar l" aria-label="Scroll {p.name} back" hidden={edges[p.id]?.start ?? true} tabindex="-1" onclick={() => scrollRow(rows[p.id], -1)}><Icon name="back" size={20} /></button>
			<button type="button" class="ar r" aria-label="Scroll {p.name} forward" hidden={edges[p.id]?.end ?? false} tabindex="-1" onclick={() => scrollRow(rows[p.id], 1)} data-testid="home-row-next"><Icon name="chev" size={20} /></button>
		</section>
	{/each}
</div>

<style>
	.hps {
		display: flex;
		flex-direction: column;
		gap: 22px;
		/* Rows run to the screen edge on a phone; the page keeps its own side padding. */
		margin-inline: calc(var(--s4, 16px) * -1);
	}
	.hr {
		position: relative;
	}
	.row {
		display: flex;
		gap: 16px;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scroll-padding-inline: var(--s4, 16px);
		padding: 2px var(--s4, 16px) 10px;
		scrollbar-width: thin;
		align-items: flex-start;
	}
	.row:focus-visible {
		outline: 2px solid var(--pu-accent, #0f9d63);
		outline-offset: 2px;
		border-radius: 12px;
	}
	.it {
		flex: 0 0 85vw;
		max-width: 360px;
		scroll-snap-align: start;
		min-width: 0;
	}
	.pj {
		display: flex;
		flex-direction: column;
		gap: 10px;
		color: inherit;
		text-decoration: none;
		padding: 12px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 16px;
		background: var(--pu-surface, #fff);
		box-sizing: border-box;
	}
	:global([data-theme='night']) .pj,
	:global([data-theme='night']) .more {
		background: rgba(255, 255, 255, 0.04);
		border-color: rgba(255, 255, 255, 0.1);
	}
	.cov {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: 12px;
		background: var(--pu-surface-2, #efefec);
	}
	.cov.ph {
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--brand-7, #0b8553);
		background: var(--brand-05, #eef8f3);
	}
	:global([data-theme='night']) .cov.ph {
		background: rgba(255, 255, 255, 0.06);
	}
	.pt {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}
	.nm {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
		font-size: 1.1rem;
	}
	.tag {
		font-size: 0.72rem;
		font-weight: 700;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--pu-accent-soft, #e7f6ee);
		color: var(--pu-accent, #0f9d63);
	}
	.one,
	.ab {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.one {
		font-weight: 600;
	}
	.ab {
		color: var(--pu-muted);
		font-size: 0.92rem;
		line-height: 1.45;
		white-space: pre-line;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.mt {
		display: flex;
		align-items: center;
		gap: 6px;
		color: var(--pu-muted);
		font-size: 0.8rem;
		margin-top: 2px;
	}
	.more {
		align-self: stretch;
		flex-basis: 60vw;
		max-width: 200px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		text-align: center;
		color: inherit;
		text-decoration: none;
		border: 1px dashed var(--pu-border, #e3e3df);
		border-radius: 16px;
		padding: 16px;
		box-sizing: border-box;
		min-height: 160px;
	}
	.mi {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--pu-accent-soft, #e7f6ee);
		color: var(--pu-accent, #0f9d63);
	}
	.mu {
		color: var(--pu-muted);
	}
	.sm {
		font-size: 0.85rem;
	}
	/* Arrow buttons: mouse only, shown while hovering the row. */
	.ar {
		display: none;
		position: absolute;
		top: 120px;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		border: 1px solid var(--pu-border, #e3e3df);
		background: var(--pu-surface, #fff);
		color: inherit;
		box-shadow: 0 4px 14px rgb(0 0 0 / 0.15);
		align-items: center;
		justify-content: center;
		cursor: pointer;
		z-index: 2;
	}
	.ar.l {
		left: 4px;
	}
	.ar.r {
		right: 4px;
	}
	@media (hover: hover) and (pointer: fine) {
		.hr:hover .ar:not([hidden]),
		.hr:focus-within .ar:not([hidden]) {
			display: inline-flex;
		}
	}
	@media (min-width: 700px) {
		.hps {
			margin-inline: 0;
		}
		.row {
			padding-inline: 0;
			scroll-padding-inline: 0;
		}
		.it {
			flex-basis: 340px;
		}
		.more {
			flex-basis: 200px;
		}
	}
</style>
