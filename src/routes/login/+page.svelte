<script lang="ts">
	import { resolve } from '$app/paths';
	import { ApiError, passwordAuth } from '$lib/api/client';
	import { isNative, signInWithProvider } from '$lib/native';
	import SignInSheet from '$lib/components/auth/SignInSheet.svelte';
	let { data } = $props();
	let mode = $state<'login' | 'register'>('login');
	let message = $state('');
	let busy = $state(false);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (busy) return;
		const form = e.currentTarget;
		if (!(form instanceof HTMLFormElement)) return;
		const fd = new FormData(form);
		busy = true;
		message = '';
		try {
			await passwordAuth({
				username: String(fd.get('username') ?? ''),
				password: String(fd.get('password') ?? ''),
				mode
			});
			location.assign(data.next || '/');
		} catch (err) {
			message = err instanceof ApiError ? err.message : 'Not signed in';
			busy = false;
		}
	}

	async function native(provider: 'apple' | 'google') {
		if (busy) return;
		busy = true;
		message = '';
		const next = encodeURIComponent(data.next || '/');
		try {
			const result = await signInWithProvider(provider);
			if (result.ok) {
				location.assign(data.next || '/');
				return;
			}
			if (result.reason === 'cancelled') {
				busy = false;
				return;
			}
			if (result.reason === 'error') {
				message = result.message || 'Native sign-in failed';
				busy = false;
				return;
			}
			// web stays on this origin. unavailable has no plugin, so the hosted site does the OAuth redirect.
			const host = result.reason === 'unavailable' ? 'https://postup.now' : '';
			location.assign(`${host}/auth/${provider}?next=${next}`);
		} catch (err) {
			message = err instanceof Error ? err.message : 'Native sign-in failed';
			busy = false;
		}
	}
</script>

<div style="display: flex; align-items: center; justify-content: center; min-height: 100vh;" class="bg-surface px-4">
	<div class="w-full" style="max-width: 24rem;">
		<div class="text-center mb-8">
			<a href={resolve('/')} class="text-2xl font-semibold text-ink hover:opacity-80 transition-opacity">postup.now</a>
			<p class="mt-2 text-sm text-muted">{data.showPassword ? (mode === 'login' ? 'Welcome back' : 'Create your account') : 'Sign in'}</p>
		</div>

		{#if data.providers.length}
			<div class="mb-6"><SignInSheet providers={data.providers} next={data.next} reason="Sign in to post up or join" /></div>
			{#if data.showPassword}
				<p class="text-center text-xs text-muted mb-4">or use your PostUp username</p>
			{/if}
		{/if}

		{#if isNative() || (!data.showPassword && !data.providers.length)}
			<div class="mb-4" style="display: grid; gap: 8px">
				<button class="btn" type="button" onclick={() => native('apple')}>Continue with Apple</button>
				<button class="btn sec" type="button" onclick={() => native('google')}>Continue with Google</button>
			</div>
		{/if}

		{#if message && !data.showPassword}<p class="text-sm text-danger mb-4">{message}</p>{/if}

		{#if data.showPassword}
		<div class="border border-line rounded-lg p-6 bg-surface">
			<div class="flex mb-6 border-b border-line">
				<button
					type="button"
					onclick={() => (mode = 'login')}
					class="flex-1 pb-3 text-sm font-medium border-b-2 transition-colors {mode === 'login' ? 'border-brand text-brand ' : 'border-transparent text-muted hover:text-ink '}"
				>Log in</button>
				<button
					type="button"
					onclick={() => (mode = 'register')}
					class="flex-1 pb-3 text-sm font-medium border-b-2 transition-colors {mode === 'register' ? 'border-brand text-brand ' : 'border-transparent text-muted hover:text-ink '}"
				>Sign up</button>
			</div>

			<form class="space-y-4" onsubmit={submit}>
				<div>
					<label for="username" class="block text-sm font-medium text-ink mb-1">Username</label>
					<input
						type="text"
						id="username"
						name="username"
						autocomplete="username"
						required
						minlength={3}
						maxlength={31}
						pattern="[a-z0-9_\-]+"
						class="w-full px-3 py-2 border border-line rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand bg-surface text-ink"
						placeholder="lowercase letters, numbers, _ -"
					/>
				</div>
				<div>
					<label for="password" class="block text-sm font-medium text-ink mb-1">Password</label>
					<input
						type="password"
						id="password"
						name="password"
						autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
						required
						minlength={6}
						maxlength={255}
						class="w-full px-3 py-2 border border-line rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand bg-surface text-ink"
						placeholder={mode === 'login' ? 'Your password' : 'At least 6 characters'}
					/>
				</div>
				{#if message}<p class="text-sm text-danger">{message}</p>{/if}
				<button
					type="submit"
					disabled={busy}
					class="w-full px-4 py-2 bg-brand text-on-brand font-medium rounded-md hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 transition-colors"
				>{mode === 'login' ? 'Log in' : 'Create account'}</button>
			</form>
		</div>
		{/if}
	</div>
</div>
