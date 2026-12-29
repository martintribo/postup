<script lang="ts" module>
	export type PickedMedia = {
		key: string;
		kind: 'image' | 'video';
		preview: string;
		url: string | null;
		poster: string | null;
		alt: string;
		busy: boolean;
		error: string;
	};
</script>

<script lang="ts">
	/**
	 * Pictures and videos for an update (up to 4). Each file goes straight to storage as soon as
	 * it is picked (uploadMedia), so big videos never pass through our server. For a video the
	 * browser also grabs a still frame and uploads it as the poster. Hidden when uploads are off.
	 */
	import { page } from '$app/state';
	import { ApiError, uploadMedia } from '$lib/api/client';
	import Icon from './Icon.svelte';

	let { items = $bindable([]), max = 4 }: { items?: PickedMedia[]; max?: number } = $props();

	const IMAGE = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
	const MB = 1024 * 1024;
	let note = $state('');

	async function posterFrame(file: File): Promise<Blob | null> {
		const url = URL.createObjectURL(file);
		try {
			const v = document.createElement('video');
			v.muted = true;
			v.playsInline = true;
			v.preload = 'auto';
			v.src = url;
			await new Promise<void>((ok, no) => {
				v.onloadeddata = () => ok();
				v.onerror = () => no(new Error('video'));
			});
			v.currentTime = Math.min(0.5, (v.duration || 1) / 4);
			await new Promise<void>((ok) => (v.onseeked = () => ok()));
			const c = document.createElement('canvas');
			c.width = v.videoWidth;
			c.height = v.videoHeight;
			c.getContext('2d')?.drawImage(v, 0, 0);
			return await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
		} catch {
			return null;
		} finally {
			URL.revokeObjectURL(url);
		}
	}

	function update(key: string, change: Partial<PickedMedia>) {
		items = items.map((m) => (m.key === key ? { ...m, ...change } : m));
	}

	async function send(file: File, key: string, kind: 'image' | 'video') {
		try {
			const ticket = await uploadMedia(file);
			let poster: string | null = null;
			if (kind === 'video') {
				const still = await posterFrame(file);
				if (still) poster = (await uploadMedia(Object.assign(still, { name: 'poster.jpg' }))).url;
			}
			update(key, { url: ticket.url, poster, busy: false });
		} catch (e) {
			update(key, { busy: false, error: e instanceof ApiError ? e.message : 'Upload failed' });
		}
	}

	function pick(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const files = [...(input.files ?? [])];
		input.value = '';
		note = '';
		for (const file of files) {
			if (items.length >= max) {
				note = `Up to ${max} pictures or videos.`;
				break;
			}
			const kind = file.type === 'video/mp4' ? 'video' : IMAGE.includes(file.type) ? 'image' : null;
			if (!kind) {
				note = 'Use PNG, JPEG, WebP, GIF or AVIF pictures, or MP4 videos.';
				continue;
			}
			if (file.size > (kind === 'video' ? 25 : 8) * MB) {
				note = kind === 'video' ? 'Videos can be up to 25 MB.' : 'Pictures can be up to 8 MB.';
				continue;
			}
			const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
			items = [
				...items,
				{
					key,
					kind,
					preview: URL.createObjectURL(file),
					url: null,
					poster: null,
					alt: '',
					busy: true,
					error: ''
				}
			];
			send(file, key, kind);
		}
	}

	function remove(key: string) {
		const m = items.find((x) => x.key === key);
		if (m) URL.revokeObjectURL(m.preview);
		items = items.filter((x) => x.key !== key);
	}
</script>

{#if page.data?.uploads === true}
	<div class="mp" data-testid="media-pick">
		{#if items.length}
			<div class="mpg">
				{#each items as m (m.key)}
					<div class="mpt" class:err={!!m.error}>
						{#if m.kind === 'video'}
							<video src={m.preview} muted playsinline preload="metadata"></video>
							<span class="mpk"><Icon name="camera" size={12} /> Video</span>
						{:else}
							<img src={m.preview} alt="" />
						{/if}
						{#if m.busy}<span class="mps" data-testid="media-uploading">Uploading…</span>{/if}
						{#if m.error}<span class="mps bad" role="alert">{m.error}</span>{/if}
						<button type="button" class="mpx" aria-label="Remove" onclick={() => remove(m.key)}
							><Icon name="x" size={14} /></button
						>
						<input
							class="mpa"
							placeholder="Describe it (alt text)"
							aria-label="Alt text"
							value={m.alt}
							oninput={(e) => update(m.key, { alt: (e.currentTarget as HTMLInputElement).value })}
						/>
					</div>
				{/each}
			</div>
		{/if}
		{#if items.length < max}
			<label class="addph mpadd">
				<Icon name="camera" size={18} />
				<span>{items.length ? 'Add more' : 'Add photos or a video'}</span>
				<input
					type="file"
					accept="image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4"
					multiple
					hidden
					onchange={pick}
					data-testid="media-input"
				/>
			</label>
		{/if}
		{#if note}<p class="mu xs" role="status">{note}</p>{/if}
	</div>
{/if}

<style>
	.mp {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.mpg {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}
	.mpt {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.mpt img,
	.mpt video {
		width: 100%;
		aspect-ratio: 4 / 3;
		object-fit: cover;
		border-radius: 12px;
		background: var(--pu-surface-2, #efefec);
		display: block;
	}
	.mpt.err img,
	.mpt.err video {
		opacity: 0.4;
	}
	.mpk {
		position: absolute;
		left: 6px;
		top: 6px;
		background: rgba(0, 0, 0, 0.6);
		color: #fff;
		font-size: 11px;
		border-radius: 999px;
		padding: 2px 7px;
		display: flex;
		gap: 4px;
		align-items: center;
	}
	.mps {
		position: absolute;
		left: 6px;
		right: 6px;
		top: 40%;
		text-align: center;
		background: rgba(0, 0, 0, 0.6);
		color: #fff;
		font-size: 12px;
		border-radius: 8px;
		padding: 4px;
	}
	.mps.bad {
		background: var(--pu-danger, #d93a3a);
	}
	.mpx {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		border: 0;
		background: rgba(0, 0, 0, 0.65);
		color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
	}
	.mpa {
		font: inherit;
		font-size: 13px;
		padding: 6px 8px;
		border-radius: 8px;
		border: 1px solid var(--pu-border, #e3e3df);
		background: var(--pu-surface, #fff);
		color: inherit;
		min-width: 0;
	}
	.mpadd {
		cursor: pointer;
	}
</style>
