<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { AlertTriangle, ArrowLeft, Terminal } from '@lucide/svelte';
</script>

<svelte:head>
	<title>{page.status} | IsItFun Lab</title>
</svelte:head>

<div
	class="flex min-h-screen flex-col items-center justify-center bg-zinc-950 p-6 font-sans text-zinc-100 selection:bg-amber-400/20 selection:text-amber-200"
>
	<div class="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-900/80 p-8 text-center shadow-2xl">
		<div
			class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400"
		>
			<AlertTriangle class="h-6 w-6" />
		</div>

		<span class="font-mono text-3xl font-extrabold text-zinc-100">
			{page.status}
		</span>

		<h1 class="mt-2 text-lg font-bold tracking-tight text-zinc-100">
			{#if page.status === 404}
				Route Not Found
			{:else if page.status === 403}
				Access Denied
			{:else}
				System Fault
			{/if}
		</h1>

		<p class="mt-2 text-xs text-zinc-400">
			{page.error?.message || 'The requested resource is unavailable or has moved.'}
		</p>

		<div class="mt-6 flex flex-col gap-2.5 sm:flex-row">
			<a
				href={resolve('/(app)/portal/dashboard')}
				class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-400 py-2.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
			>
				<Terminal class="h-3.5 w-3.5" /> Open Lab
			</a>
			<a
				href={resolve('/(website)')}
				class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 py-2.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
			>
				<ArrowLeft class="h-3.5 w-3.5" /> Home
			</a>
		</div>
	</div>
</div>
