<script lang="ts">
	/** Short confirmation. Area agents render one when an action finishes. */
	let { message }: { message: string } = $props();
</script>

<div class="pu-toast" role="status" data-testid="toast">{message}</div>

<style>
	.pu-toast {
		position: fixed;
		z-index: 40;
		left: 50%;
		bottom: calc(var(--tab, 62px) + 12px);
		transform: translateX(-50%);
		max-width: calc(100% - 32px);
		padding: 10px 16px;
		border-radius: var(--pill, 999px);
		background: var(--n900, #161615);
		color: #fff;
		font-size: var(--t-sm, 13.5px);
		font-weight: 600;
	}
</style>
