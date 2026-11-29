<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { resolveReport } from '$lib/api/client';
	let { data } = $props();
	let busy = $state<number | null>(null);

	async function act(id: number, action: 'hide' | 'dismiss') {
		if (busy != null) return;
		busy = id;
		try {
			await resolveReport(id, action);
			await invalidateAll();
		} finally {
			busy = null;
		}
	}
</script>

<main style="max-width: 900px; margin: 0 auto; padding: 20px; font-family: var(--pu-font)" data-testid="admin-reports">
	<h1>Open reports ({data.reports.length})</h1>
	<table style="width: 100%; border-collapse: collapse">
		<thead><tr><th align="left">When</th><th align="left">What</th><th align="left">Reason</th><th></th></tr></thead>
		<tbody>
			{#each data.reports as r (r.id)}
				<tr style="border-top: 1px solid var(--pu-border)">
					<td>{new Date(r.createdAt).toLocaleString()}</td>
					<td>{r.targetType} #{r.targetId}{#if r.targetType === 'post'} · <a href={resolve('/postups/[id]', { id: String(r.targetId) })}>open</a>{/if}</td>
					<td>{r.reason}{#if r.details}<div style="color: var(--pu-muted)">{r.details}</div>{/if}</td>
					<td>
						<span style="display: flex; gap: 6px">
							<button type="button" disabled={busy === r.id} onclick={() => act(r.id, 'hide')}>Hide it</button>
							<button type="button" disabled={busy === r.id} onclick={() => act(r.id, 'dismiss')}>Dismiss</button>
						</span>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</main>
