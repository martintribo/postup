<script lang="ts">
	/** Terms of service. Draft for Martin's review; bracketed items are placeholders. */
	import { resolve } from '$app/paths';
	import TopBar from '$lib/components/ui/TopBar.svelte';
</script>

<div class="acctscr legal-doc" data-testid="terms">
	<TopBar title="Terms" />
	<article class="pad">
		<h1>Terms of Service</h1>
		<p class="mu sm">Draft for review. Last updated December 7, 2026</p>

		<p>
			These terms cover your use of PostUp (postup.now and the PostUp apps), run by [operator name]. By using PostUp you
			agree to them. Our <a href={resolve('/privacy')}>Privacy Policy</a> explains what we do with your data.
		</p>

		<h2>Your account</h2>
		<p>
			You need to be at least 13, or the minimum age where you live, to use PostUp. Keep your sign-in secure. You're
			responsible for what is posted from your account, including by an AI agent you connect to it.
		</p>

		<h2>Using PostUp</h2>
		<p>Be a good neighbor. Don't:</p>
		<ul>
			<li>harass, threaten, stalk or impersonate anyone;</li>
			<li>post spam, ads, scams or misleading postups;</li>
			<li>post up somewhere you aren't, or for a time you won't be there;</li>
			<li>post anything illegal, sexual, hateful, or that you don't have the right to share;</li>
			<li>scrape the service, get around rate limits or blocks, or interfere with how it runs.</li>
		</ul>
		<p>
			Meeting people from the internet carries real-world risk. Meet in public, use your judgment, and report anything
			that feels wrong. We don't screen users and aren't responsible for how people behave offline.
		</p>

		<h2>Your content</h2>
		<p>
			You own what you post. You give us a worldwide, non-exclusive, royalty-free license to store, display and share it
			on PostUp, only as needed to run the service, and to show public content to other people. The license ends when you
			delete the content or your account, except for copies that other people's postups or our records still need, as the
			Privacy Policy describes.
		</p>

		<h2>Our right to remove content</h2>
		<p>
			We can remove content or suspend or close accounts that break these terms or put people at risk. You can stop
			using PostUp and delete your account at any time from Settings.
		</p>

		<h2>No warranty</h2>
		<p>
			PostUp is provided "as is", with no warranties of any kind. Cafe details, hours and locations come from third
			parties and may be wrong. To the extent the law allows, [operator name] isn't liable for indirect or consequential
			losses from using PostUp, and our total liability is limited to [$100].
		</p>

		<h2>Changes</h2>
		<p>
			We may update these terms. We'll change the date above, and tell you in the app before a significant change takes
			effect. If you keep using PostUp after that, you accept the new terms.
		</p>

		<h2>Governing law</h2>
		<p>These terms are governed by the laws of [state], United States, and disputes go to the courts there.</p>

		<h2>Contact</h2>
		<p>[contact email]</p>

		<p class="mu sm"><a href={resolve('/privacy')}>Privacy Policy</a></p>
	</article>
</div>
