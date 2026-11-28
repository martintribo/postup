<script lang="ts">
	/** Filter chip. `on` is the selected state. */
	let { label, on = false }: { label: string; on?: boolean } = $props();
</script>

<span class={['chip', { on }]} data-testid="chip">{label}</span>
