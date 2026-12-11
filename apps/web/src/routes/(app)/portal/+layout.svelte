<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { LayoutGrid, Shield, LogOut, Menu, X } from '@lucide/svelte';

	let { data, children } = $props();

	const currentPath = $derived(page.url.pathname);
	const isLabActive = $derived(
		currentPath.startsWith('/portal/dashboard') || currentPath.startsWith('/portal/projects')
	);
	let mobileMenuOpen = $state(false);
</script>

<div
	class="flex min-h-screen flex-col bg-zinc-950 font-sans text-zinc-100 selection:bg-amber-400/20 selection:text-amber-200"
>
	<!-- Unified Dark DevKit Header -->
	<header class="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur-md">
		<div class="mx-auto flex max-w-7xl items-center justify-between px-6 py-3 lg:px-12">
			<div class="flex items-center gap-8">
				<a href={resolve('/(app)/portal/dashboard')} class="flex items-center gap-2.5">
					<span
						class="flex h-7 w-7 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10"
						aria-hidden="true"
					>
						<span class="h-2.5 w-2.5 rounded-xs bg-amber-400"></span>
					</span>
					<div class="flex items-center gap-2">
						<span class="text-sm font-bold tracking-tight text-zinc-100">IsItFun</span>
						<span
							class="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-400"
							>Beta</span
						>
						{#if data.isLiveConnected && import.meta.env.DEV}
							<span
								class="animate-pulse rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-rose-400 uppercase"
							>
								Live Prod DB
							</span>
						{/if}
					</div>
				</a>

				<nav class="hidden items-center gap-1 sm:flex">
					<a
						href={resolve('/(app)/portal/dashboard')}
						class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors {isLabActive
							? 'bg-zinc-900 text-amber-400'
							: 'text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-100'}"
					>
						<LayoutGrid class="h-3.5 w-3.5" /> Projects
					</a>
					{#if data.user?.role === 'admin'}
						<a
							href={resolve('/(app)/portal/admin')}
							class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors {currentPath.startsWith(
								'/portal/admin'
							)
								? 'bg-zinc-900 text-emerald-400'
								: 'text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-100'}"
						>
							<Shield class="h-3.5 w-3.5" /> Admin
						</a>
					{/if}
				</nav>
			</div>

			<div class="flex items-center gap-2 sm:gap-3">
				{#if data.user?.email}
					<span
						class="hidden rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] text-zinc-400 md:inline-block"
					>
						{data.user.email}
					</span>
				{/if}
				<form method="POST" action="/auth?/signOut" class="hidden sm:block">
					<button
						type="submit"
						class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100"
					>
						<LogOut class="h-3.5 w-3.5" /> Sign Out
					</button>
				</form>
				<button
					type="button"
					aria-label="Toggle navigation menu"
					aria-expanded={mobileMenuOpen}
					onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
					class="inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-300 hover:border-zinc-700 sm:hidden"
				>
					{#if mobileMenuOpen}
						<X class="h-4 w-4" />
					{:else}
						<Menu class="h-4 w-4" />
					{/if}
				</button>
			</div>
		</div>

		{#if mobileMenuOpen}
			<div class="border-t border-zinc-800 bg-zinc-950 px-6 py-4 sm:hidden">
				<nav class="flex flex-col gap-1.5">
					<a
						href={resolve('/(app)/portal/dashboard')}
						onclick={() => (mobileMenuOpen = false)}
						class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold {isLabActive
							? 'bg-zinc-900 text-amber-400'
							: 'text-zinc-400 hover:bg-zinc-900'}"
					>
						<LayoutGrid class="h-4 w-4" /> Projects
					</a>
					{#if data.user?.role === 'admin'}
						<a
							href={resolve('/(app)/portal/admin')}
							onclick={() => (mobileMenuOpen = false)}
							class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold {currentPath.startsWith(
								'/portal/admin'
							)
								? 'bg-zinc-900 text-emerald-400'
								: 'text-zinc-400 hover:bg-zinc-900'}"
						>
							<Shield class="h-4 w-4" /> Admin
						</a>
					{/if}
					{#if data.user?.email}
						<div class="mt-2 truncate border-t border-zinc-800 pt-2 font-mono text-[11px] text-zinc-500">
							{data.user.email}
						</div>
					{/if}
					<form method="POST" action="/auth?/signOut" class="mt-2">
						<button
							type="submit"
							class="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-700"
						>
							<LogOut class="h-3.5 w-3.5" /> Sign Out
						</button>
					</form>
				</nav>
			</div>
		{/if}
	</header>

	<div class="flex flex-1 flex-col">
		{@render children()}
	</div>
</div>
