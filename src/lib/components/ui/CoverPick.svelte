<script lang="ts">
	/**
	 * Pick a project's cover: one of the project's update pictures, a new upload (straight to
	 * storage, like update media), or none (then the newest update's picture shows). Used by the
	 * project edit screen and the draft review.
	 */
	import { ApiError, uploadMedia } from '$lib/api/client';
	import type { ProjectCover } from '$lib/contracts';

	let {
		value = $bindable(null),
		choices = [],
		fallback = null,
		disabled = false
	}: {
		value?: ProjectCover | null;
		/** Pictures already on our storage (the project's update media), newest first. */
		choices?: ProjectCover[];
		/** What shows when no cover is set. */
		fallback?: string | null;
		disabled?: boolean;
	} = $props();

	const IMAGE = 'image/png,image/jpeg,image/webp,image/gif,image/avif';
	let busy = $state(false);
	let note = $state('');
	const shown = $derived(value?.url ?? fallback);

	async function upload(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		if (!IMAGE.split(',').includes(file.type)) {
			note = 'Pick a PNG, JPEG, WebP, GIF or AVIF picture.';
			return;
		}
		if (file.size > 8 * 1024 * 1024) {
			note = 'Pictures can be up to 8 MB.';
			return;
		}
		busy = true;
		note = '';
		try {
			const t = await uploadMedia(file);
			value = { url: t.url, alt: value?.alt ?? '' };
		} catch (err) {
			note = err instanceof ApiError ? err.message : 'The upload did not go through. Try again.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="cp" data-testid="cover-pick">
	<div class="pv">
		{#if shown}
			<img src={shown} alt={value?.alt ?? ''} data-testid="cover-preview" />
		{:else}
			<span class="mu sm">No picture yet</span>
		{/if}
	</div>
	<p class="mu xs" data-testid="cover-state">
		{#if value}Cover picture{:else if fallback}No cover set: showing the newest update's picture{:else}No cover set{/if}
	</p>
	{#if choices.length}
		<div class="ch" role="group" aria-label="Pick a cover from the updates">
			{#each choices as c (c.url)}
				<button
					type="button"
					class="th"
					aria-pressed={value?.url === c.url}
					aria-label="Use this picture as the cover{c.alt ? `: ${c.alt}` : ''}"
					{disabled}
					onclick={() => (value = { url: c.url, alt: value?.alt || c.alt || '', width: c.width ?? null, height: c.height ?? null })}
					data-testid="cover-choice"
				>
					<img src={c.url} alt="" loading="lazy" decoding="async" width="64" height="64" />
				</button>
			{/each}
		</div>
	{/if}
	<div class="row">
		<label class="btn sec up" class:off={disabled || busy}>
			{busy ? 'Uploading…' : 'Upload a picture'}
			<input type="file" accept={IMAGE} disabled={disabled || busy} onchange={upload} data-testid="cover-upload" />
		</label>
		{#if value}<button type="button" class="btn sec" {disabled} onclick={() => (value = null)} data-testid="cover-clear">No cover</button>{/if}
	</div>
	{#if value}
		<label class="alt"><span class="sm">Describe the picture (for screen readers)</span>
			<input value={value.alt ?? ''} maxlength="200" {disabled} oninput={(e) => value && (value = { ...value, alt: (e.currentTarget as HTMLInputElement).value })} data-testid="cover-alt" /></label>
	{/if}
	{#if note}<p class="err sm" role="alert">{note}</p>{/if}
</div>

<style>
	.cp {
		display: flex;
		flex-direction: column;
		gap: 8px;
		width: 100%;
		align-self: stretch;
		min-width: 0;
	}
	/* Form screens restyle every label as a small caps heading; these are a button and a field. */
	.cp .up,
	.cp .alt {
		text-transform: none;
		letter-spacing: 0;
		font-family: inherit;
		font-style: normal;
		margin-top: 0;
	}
	.cp .alt {
		color: inherit;
		font-weight: 400;
	}
	.pv {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		aspect-ratio: 16 / 9;
		max-height: 220px;
		border-radius: 12px;
		overflow: hidden;
		background: var(--pu-surface-2, #efefec);
		border: 1px solid var(--pu-border, #e3e3df);
	}
	.pv img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.ch {
		display: flex;
		gap: 6px;
		overflow-x: auto;
		padding-bottom: 2px;
	}
	.th {
		flex: none;
		width: 64px;
		height: 64px;
		padding: 0;
		border-radius: 10px;
		overflow: hidden;
		border: 2px solid transparent;
		background: var(--pu-surface-2, #efefec);
		cursor: pointer;
	}
	.th[aria-pressed='true'] {
		border-color: var(--pu-accent, #0f9d63);
	}
	.th img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.up {
		position: relative;
		overflow: hidden;
		cursor: pointer;
	}
	.up.off {
		opacity: 0.5;
		pointer-events: none;
	}
	.up input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	.alt {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.alt input {
		width: 100%;
		box-sizing: border-box;
		font: inherit;
		padding: 8px;
		border: 1px solid var(--pu-border, #e3e3df);
		border-radius: 8px;
		background: var(--pu-surface, #fff);
		color: inherit;
	}
	.mu {
		color: var(--pu-muted);
		margin: 0;
	}
	.err {
		color: var(--pu-danger, #b42318);
		margin: 0;
	}
	.sm {
		font-size: 0.85rem;
	}
	.xs {
		font-size: 0.75rem;
	}
</style>
