<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Lock, AlertCircle, ArrowLeft } from '@lucide/svelte';

	let { data, form } = $props();

	let isSubmitting = $state(false);
</script>

<svelte:head>
	<title
		>{data.projectName ? `${data.projectName} — Playtest Access` : 'Playtest Access'} — IsItFun</title
	>
	<meta
		name="description"
		content="Enter your playtest code to start playing in your browser."
	/>
</svelte:head>

<main class="relative flex min-h-screen items-center justify-center p-6 font-sans text-zinc-100">
	<div class="relative z-10 w-full max-w-md">
		{#if data.notFound}
			<div class="rounded-xl border border-zinc-800 bg-zinc-900/90 p-8 text-center shadow-2xl">
				<div
					class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400"
				>
					<AlertCircle class="h-6 w-6" />
				</div>
				<h1 class="text-xl font-bold tracking-tight text-zinc-100">Playtest Unavailable</h1>
				<p class="mt-2 text-sm leading-relaxed text-zinc-400">
					This playtest link is missing or no longer active. Ask the developer for an updated link.
				</p>
				<a
					href={resolve('/(website)')}
					class="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-600"
				>
					<ArrowLeft class="h-4 w-4" /> Return to IsItFun
				</a>
			</div>
		{:else}
			<div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/90 shadow-2xl">
				<div
					class="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/60 px-6 py-3"
				>
					<div class="flex items-center gap-2.5">
						<span
							class="flex h-6 w-6 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10"
							aria-hidden="true"
						>
							<span class="h-2 w-2 rounded-xs bg-amber-400"></span>
						</span>
						<span class="text-xs font-bold tracking-tight text-zinc-100">IsItFun</span>
					</div>
					<span
						class="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-400"
					>
						Invite Only
					</span>
				</div>

				<div class="p-8">
					<div class="mb-6 text-center">
						<div
							class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400"
						>
							<Lock class="h-5 w-5" />
						</div>
						<h1 class="text-xl font-bold tracking-tight text-zinc-100">{data.projectName}</h1>
						<p class="mt-1.5 text-sm text-zinc-400">
							Enter your playtest code to start playing in your browser.
						</p>
					</div>

					<form
						method="POST"
						action="?/verify"
						use:enhance={() => {
							isSubmitting = true;
							return ({ update }) => {
								isSubmitting = false;
								update();
							};
						}}
						class="space-y-4"
					>
						<input type="hidden" name="projectId" value={data.projectId} />

						<div>
							<label
								class="mb-1.5 block font-mono text-[11px] font-semibold tracking-wider text-zinc-400 uppercase"
								for="playtest-password"
							>
								Playtest Code
							</label>
							<input
								id="playtest-password"
								type="text"
								name="password"
								placeholder="ENTER CODE"
								class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-center font-mono text-sm tracking-widest text-zinc-100 uppercase placeholder-zinc-600 focus:border-amber-400 focus:ring-0 focus:outline-none"
								required
							/>

							{#if data.urlError || form?.error}
								<p
									id="error-message"
									class="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-center text-xs font-medium text-rose-300"
								>
									{data.urlError || form?.error}
								</p>
							{:else if form?.missing}
								<p
									id="error-message"
									class="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-center text-xs font-medium text-rose-300"
								>
									Enter a playtest code to continue.
								</p>
							{:else if form?.incorrect}
								<p
									id="error-message"
									class="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-center text-xs font-medium text-rose-300"
								>
									Invalid, paused, or expired code. Check with the developer.
								</p>
							{/if}
						</div>

						<button
							type="submit"
							class="w-full rounded-lg bg-amber-400 py-2.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-50"
							disabled={isSubmitting}
						>
							{isSubmitting ? 'Checking code...' : 'Start Playtest'}
						</button>

						<p class="pt-1 text-center font-mono text-[11px] text-zinc-500">
							Plays directly in your browser · No account required.
						</p>
					</form>
				</div>
			</div>

			<div class="mt-6 text-center">
				<a
					href={resolve('/(website)')}
					class="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300"
				>
					<ArrowLeft class="h-3.5 w-3.5" /> Return to IsItFun
				</a>
			</div>
		{/if}
	</div>
</main>
