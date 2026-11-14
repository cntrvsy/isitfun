<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { authClient } from '#lib/auth-client.js';
	import { AlertCircle, Users, ArrowLeft, Loader2, Terminal, Shield, UserCheck } from '@lucide/svelte';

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
	<title>Sign In | IsItFun</title>
	<meta
		name="description"
		content="Sign in to your IsItFun playtesting and game developer account."
	/>
</svelte:head>

<div class="flex min-h-[85vh] flex-col items-center justify-center p-6">
	<div class="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
		<!-- Top Accent Bar -->
		<div class="h-1.5 bg-linear-to-r from-purple-600 via-indigo-600 to-blue-600"></div>

		<div class="space-y-6 px-6 py-8 sm:px-8">
			<!-- Branding -->
			<div class="space-y-2 text-center">
				<div
					class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-lg text-white shadow-xs"
				>
					🎮
				</div>
				<h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">IsItFun</h1>
				<p class="text-xs text-slate-500">
					Playtest builds. Inspect telemetry. Build better games.
				</p>
			</div>

			{#if data.hasPendingInvite}
				<div
					class="flex items-start gap-3 rounded-xl border border-purple-200 bg-purple-50/70 p-4 text-xs text-purple-900"
				>
					<Users class="mt-0.5 h-4 w-4 shrink-0 text-purple-600" />
					<div>
						<p class="font-bold">Team Invitation Detected</p>
						<p class="mt-0.5 leading-relaxed text-purple-700">
							Sign in with the Google or GitHub account matching your invited email address to join
							the workspace.
						</p>
					</div>
				</div>
			{/if}

			{#if displayError}
				<div
					class="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
				>
					<AlertCircle class="h-4 w-4 shrink-0 text-rose-600" />
					<span>{displayError}</span>
				</div>
			{/if}

			<!-- Primary OAuth Sign-In -->
			<div class="space-y-3">
				<button
					type="button"
					onclick={() => handleSocialSignIn('github')}
					disabled={socialLoading !== null}
					class="flex w-full items-center justify-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-xs transition-all hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
				>
					{#if socialLoading === 'github'}
						<Loader2 class="h-4 w-4 animate-spin" />
					{:else}
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="18"
							height="18"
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
					class="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-700 shadow-xs transition-all hover:bg-slate-50 active:scale-[0.99] disabled:opacity-50"
				>
					{#if socialLoading === 'google'}
						<Loader2 class="h-4 w-4 animate-spin text-slate-500" />
					{:else}
						<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 48 48">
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
			</div>

			{#if import.meta.env.DEV && data.isDev}
				<div class="border-t border-dashed border-slate-200 pt-5">
					<div class="mb-3 flex items-center justify-between">
						<span
							class="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-amber-700 uppercase"
						>
							<Terminal class="h-3.5 w-3.5" /> Local Dev Quick Sign-In
						</span>
						<span class="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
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
							class="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs transition-all hover:border-purple-300 hover:bg-purple-50/60 disabled:opacity-50"
						>
							<span class="flex items-center gap-2 font-semibold text-slate-900">
								{#if devLoading === 'developer'}
									<Loader2 class="h-3.5 w-3.5 animate-spin text-purple-600" />
								{:else}
									<UserCheck class="h-3.5 w-3.5 text-purple-600" />
								{/if}
								Developer
							</span>
							<span class="font-mono text-[11px] text-slate-500">dev@local.isitfun</span>
						</button>

						<button
							type="submit"
							name="persona"
							value="admin"
							disabled={socialLoading !== null || devLoading !== null}
							class="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs transition-all hover:border-purple-300 hover:bg-purple-50/60 disabled:opacity-50"
						>
							<span class="flex items-center gap-2 font-semibold text-slate-900">
								{#if devLoading === 'admin'}
									<Loader2 class="h-3.5 w-3.5 animate-spin text-indigo-600" />
								{:else}
									<Shield class="h-3.5 w-3.5 text-indigo-600" />
								{/if}
								Admin
							</span>
							<span class="font-mono text-[11px] text-slate-500">admin@local.isitfun</span>
						</button>

						<button
							type="submit"
							name="persona"
							value="teammate"
							disabled={socialLoading !== null || devLoading !== null}
							class="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs transition-all hover:border-purple-300 hover:bg-purple-50/60 disabled:opacity-50"
						>
							<span class="flex items-center gap-2 font-semibold text-slate-900">
								{#if devLoading === 'teammate'}
									<Loader2 class="h-3.5 w-3.5 animate-spin text-emerald-600" />
								{:else}
									<Users class="h-3.5 w-3.5 text-emerald-600" />
								{/if}
								Teammate
							</span>
							<span class="font-mono text-[11px] text-slate-500">teammate@local.isitfun</span>
						</button>
					</form>
				</div>
			{/if}

			<p class="px-2 text-center text-[11px] leading-relaxed text-slate-500">
				By continuing, you agree to our
				<a
					href={resolve('/(website)/terms')}
					class="font-semibold text-purple-700 hover:underline">Terms of Service</a
				>
				and
				<a
					href={resolve('/(website)/privacy')}
					class="font-semibold text-purple-700 hover:underline">Privacy Policy</a
				>.
			</p>
		</div>

		<div class="border-t border-slate-100 bg-slate-50/70 py-3 text-center">
			<p class="text-[11px] font-medium text-slate-400">Protected by Better Auth OAuth 2.0</p>
		</div>
	</div>

	<div class="mt-6">
		<a
			href={resolve('/(website)')}
			class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
		>
			<ArrowLeft class="h-3.5 w-3.5" /> Back to IsItFun
		</a>
	</div>
</div>
