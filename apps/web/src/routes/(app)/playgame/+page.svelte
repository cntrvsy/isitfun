<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Lock, AlertCircle, ArrowLeft } from '@lucide/svelte';

	let { data, form } = $props();

	let isSubmitting = $state(false);
</script>

<svelte:head>
	<title>Playtest Access Gate | IsItFun Lab</title>
	<meta
		name="description"
		content="Enter the playtest access key to launch this game build."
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
				<p class="mt-2 text-xs leading-relaxed text-zinc-400">
					This playtest link is missing or no longer active. Request a valid invite link from the
					game developer.
				</p>
				<a
					href={resolve('/(website)')}
					class="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-600"
				>
					<ArrowLeft class="h-4 w-4" /> Return Home
				</a>
			</div>
		{:else}
			<div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/90 shadow-2xl">
				<div class="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/60 px-6 py-3">
					<span class="font-mono text-[11px] font-semibold tracking-wider text-zinc-400 uppercase"
						>ACCESS GATE</span
					>
					<span class="inline-flex items-center gap-1.5 font-mono text-[10px] text-amber-400">
						<span class="h-1.5 w-1.5 rounded-full bg-amber-400"></span> KEY REQUIRED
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
						<p class="mt-1 text-xs text-zinc-400">
							Enter the developer's playtest key to boot this WebGL build.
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
								Access Key
							</label>
							<input
								id="playtest-password"
								type="text"
								name="password"
								placeholder="ENTER KEY"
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
							{:else if form?.incorrect}
								<p
									id="error-message"
									class="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 text-center text-xs font-medium text-rose-300"
								>
									Invalid, paused, or expired access key. Check with the developer.
								</p>
							{/if}
						</div>

						<button
							type="submit"
							class="w-full rounded-lg bg-amber-400 py-2.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-50"
							disabled={isSubmitting}
						>
							{isSubmitting ? 'Verifying...' : 'Unlock & Launch Build'}
						</button>
					</form>
				</div>
			</div>

			<div class="mt-6 text-center">
				<a
					href={resolve('/(website)')}
					class="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300"
				>
					<ArrowLeft class="h-3.5 w-3.5" /> Back to IsItFun Lab
				</a>
			</div>
		{/if}
	</div>
</main>
