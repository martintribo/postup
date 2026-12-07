<script lang="ts">
	/** Privacy and Terms links. Google's OAuth review needs the privacy policy linked from the home page. */
	import { resolve } from '$app/paths';
</script>

<nav class="legal-links xs mu" aria-label="Legal" data-testid="legal-links">
	<a href={resolve('/privacy')}>Privacy</a>
	<span aria-hidden="true">·</span>
	<a href={resolve('/terms')}>Terms</a>
</nav>

<style>
	.legal-links {
		display: flex;
		justify-content: center;
		gap: 6px;
		padding: var(--s3) 0 var(--s2);
	}
	.legal-links a {
		color: inherit;
	}
</style>
