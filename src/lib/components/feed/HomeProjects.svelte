<script lang="ts">
	/**
	 * Home's "What people are building": each project with its cover and description, beside its
	 * newest updates as compact tweet cards. Desktop: project left, cards right. Phone: the project,
	 * then one card. Only the very first picture on the page loads eagerly.
	 */
	import { resolve } from '$app/paths';
	import type { HomeProject } from '$lib/contracts';
	import UpdateCard from '$lib/components/ui/UpdateCard.svelte';
	import Av from '$lib/components/ui/Av.svelte';

	let { projects }: { projects: HomeProject[] } = $props();
	const KIND: Record<string, string> = { software: 'Code', code: 'Code', game: 'Game', art: 'Art', hardware: 'Hardware', writing: 'Writing', business: 'Business', activities: 'Activities', other: 'Project' };
	let failed = $state<Record<number, boolean>>({});
</script>

<div class="hps" data-testid="home-projects">
	{#each projects as p, i (p.id)}
		<article class="hp" data-testid="home-project" data-project-id={p.id}>
			<a class="pj" href={resolve('/projects/[id]', { id: String(p.id) })}>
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
				{/if}
				<div class="pt">
					<div class="nm"><b>{p.name}</b>{#if p.type}<span class="tag">{KIND[p.type] ?? p.type}</span>{/if}</div>
					{#if p.short}<p class="one">{p.short}</p>{/if}
					{#if p.about && p.about !== p.short}<p class="ab" data-testid="home-project-about">{p.about}</p>{/if}
					<div class="mt">{#if p.owner}<Av name={p.owner} src={p.ownerAvatar} size={20} />{/if}<span>{p.meta}</span></div>
				</div>
			</a>
			{#if p.cards.length}
				<div class="cards">
					{#each p.cards as u, k (u.id)}
						<div class="cw" class:extra={k > 0}>
							<UpdateCard {u} showProject={false} compact eager={i === 0 && k === 0 && !p.cover} />
						</div>
					{/each}
				</div>
			{/if}
		</article>
	{/each}
</div>

<style>
	.hps {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.hp {
		display: grid;
		grid-template-columns: 1fr;
		gap: 12px;
		padding-bottom: 20px;
		border-bottom: 1px solid var(--pu-border, #e3e3df);
	}
	.hp:last-child {
		border-bottom: 0;
	}
	.pj {
		display: flex;
		flex-direction: column;
		gap: 10px;
		color: inherit;
		text-decoration: none;
		min-width: 0;
	}
	.cov {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: 14px;
		background: var(--pu-surface-2, #efefec);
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
	.cards {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}
	/* Phone: the project, then one card. */
	.cw.extra {
		display: none;
	}
	@media (min-width: 900px) {
		.hp {
			grid-template-columns: minmax(260px, 340px) minmax(0, 1fr);
			gap: 24px;
			align-items: start;
		}
		.cw.extra {
			display: block;
		}
		.cards {
			max-width: 600px;
		}
	}
</style>
