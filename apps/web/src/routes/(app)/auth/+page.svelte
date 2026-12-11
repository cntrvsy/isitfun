<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { authClient } from '#lib/auth-client.js';
	import { AlertCircle, ArrowLeft, Loader2, Terminal, Shield, UserCheck } from '@lucide/svelte';

	let { data, form } = $props();

	let socialLoading = $state<'github' | 'google' | null>(null);
	let devLoading = $state<string | null>(null);
	let signInError = $state<string | null>(null);
	const displayError = $derived(signInError || form?.error || null);

	async function handleSocialSignIn(provider: 'github' | 'google') {
		socialLoading = provider;
		signInError = null;
		try {
			await authClient.signIn.social({
				provider,
				callbackURL: data.callbackURL || '/portal/dashboard'
			});
		} catch (err: unknown) {
			signInError = (err as Error)?.message || `Failed to sign in with ${provider}`;
			socialLoading = null;
		}
	}
</script>

<svelte:head>
	<title>Sign in — IsItFun</title>
	<meta
		name="description"
		content="Sign in to IsItFun to upload browser builds, collect screenshot pins, and compare versions."
	/>
</svelte:head>

<div class="flex min-h-[85vh] flex-col items-center justify-center p-6">
	<div class="w-full max-w-md overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/90 shadow-2xl">
		<div class="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/70 px-6 py-3">
			<div class="flex items-center gap-2.5">
				<span
					class="flex h-6 w-6 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10"
					aria-hidden="true"
				>
					<span class="h-2 w-2 rounded-xs bg-amber-400"></span>
				</span>
				<span class="text-xs font-bold tracking-tight text-zinc-100">IsItFun</span>
			</div>
			<span class="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-400">
				Beta
			</span>
		</div>

		<div class="space-y-6 px-6 py-8 sm:px-8">
			<div class="space-y-2 text-center">
				<h1 class="text-2xl font-extrabold tracking-tight text-zinc-100">Sign in to IsItFun</h1>
				<p class="text-sm text-zinc-400">
					Upload browser builds, collect screenshot pins, and compare versions.
				</p>
			</div>

			{#if displayError}
				<div
					class="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-medium text-rose-300"
				>
					<AlertCircle class="h-4 w-4 shrink-0 text-rose-400" />
					<span>{displayError}</span>
				</div>
			{/if}

			<div class="space-y-3">
				<button
					type="button"
					onclick={() => handleSocialSignIn('github')}
					disabled={socialLoading !== null}
					class="flex w-full items-center justify-center gap-2.5 rounded-lg bg-zinc-100 px-4 py-3 text-xs font-bold text-zinc-950 transition-colors hover:bg-white disabled:opacity-50"
				>
					{#if socialLoading === 'github'}
						<Loader2 class="h-4 w-4 animate-spin" />
					{:else}
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="17"
							height="17"
							viewBox="0 0 24 24"
							fill="currentColor"
						>
							<path
								d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 21.795 24 17.298 24 12c0-6.627-5.373-12-12-12"
							/>
						</svg>
					{/if}
					<span>Continue with GitHub</span>
				</button>

				<button
					type="button"
					onclick={() => handleSocialSignIn('google')}
					disabled={socialLoading !== null}
					class="flex w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-900 disabled:opacity-50"
				>
					{#if socialLoading === 'google'}
						<Loader2 class="h-4 w-4 animate-spin text-zinc-400" />
					{:else}
						<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 48 48">
							<path
								fill="#FFC107"
								d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24s8.955,20,20,20s20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"
							/>
							<path
								fill="#FF3D00"
								d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"
							/>
							<path
								fill="#4CAF50"
								d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"
							/>
							<path
								fill="#1976D2"
								d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"
							/>
						</svg>
					{/if}
					<span>Continue with Google</span>
				</button>

				<p class="pt-1 text-center font-mono text-[11px] text-zinc-500">
					Open beta · No credit card required.
				</p>
			</div>

			{#if import.meta.env.DEV && data.isDev}
				<div class="border-t border-dashed border-zinc-800 pt-5">
					<div class="mb-3 flex items-center justify-between">
						<span
							class="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-amber-400 uppercase"
						>
							<Terminal class="h-3.5 w-3.5" /> Local Dev Quick Sign-In
						</span>
						<span class="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
							DEV ONLY
						</span>
					</div>

					<form
						method="POST"
						action="?/devLogin"
						class="space-y-2"
						use:enhance={({ submitter }) => {
							const persona =
								submitter instanceof HTMLButtonElement ? submitter.value : 'developer';
							devLoading = persona;
							signInError = null;
							return async ({ update }) => {
								devLoading = null;
								await update();
							};
						}}
					>
						<input type="hidden" name="callbackURL" value={data.callbackURL} />

						<button
							type="submit"
							name="persona"
							value="developer"
							disabled={socialLoading !== null || devLoading !== null}
							class="flex w-full items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-left text-xs transition-colors hover:border-amber-500/50 disabled:opacity-50"
						>
							<span class="flex items-center gap-2 font-semibold text-zinc-100">
								{#if devLoading === 'developer'}
									<Loader2 class="h-3.5 w-3.5 animate-spin text-amber-400" />
								{:else}
									<UserCheck class="h-3.5 w-3.5 text-amber-400" />
								{/if}
								Developer
							</span>
							<span class="font-mono text-[11px] text-zinc-500">dev@local.isitfun</span>
						</button>

						<button
							type="submit"
							name="persona"
							value="admin"
							disabled={socialLoading !== null || devLoading !== null}
							class="flex w-full items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-left text-xs transition-colors hover:border-amber-500/50 disabled:opacity-50"
						>
							<span class="flex items-center gap-2 font-semibold text-zinc-100">
								{#if devLoading === 'admin'}
									<Loader2 class="h-3.5 w-3.5 animate-spin text-emerald-400" />
								{:else}
									<Shield class="h-3.5 w-3.5 text-emerald-400" />
								{/if}
								Admin
							</span>
							<span class="font-mono text-[11px] text-zinc-500">admin@local.isitfun</span>
						</button>
					</form>
				</div>
			{/if}

			<p class="px-2 text-center text-[11px] leading-relaxed text-zinc-500">
				By signing in, you agree to our
				<a
					href={resolve('/(website)/terms')}
					class="font-semibold text-zinc-300 hover:text-amber-400">Terms</a
				>
				and
				<a
					href={resolve('/(website)/privacy')}
					class="font-semibold text-zinc-300 hover:text-amber-400">Privacy Policy</a
				>.
			</p>
		</div>
	</div>

	<div class="mt-6">
		<a
			href={resolve('/(website)')}
			class="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-200"
		>
			<ArrowLeft class="h-3.5 w-3.5" /> Back to IsItFun
		</a>
	</div>
</div>
