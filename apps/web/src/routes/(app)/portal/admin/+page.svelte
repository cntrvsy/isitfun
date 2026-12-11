<script lang="ts">
	import { enhance } from '$app/forms';
	import Footer from '#lib/components/Footer.svelte';
	import {
		Users,
		Package,
		Activity,
		BarChart3,
		Database,
		HardDrive,
		Zap,
		AlertOctagon,
		Power
	} from '@lucide/svelte';

	let { data, form } = $props();

	let togglingKillSwitch = $state(false);
	const killSwitchActive = $derived(Boolean(data.killSwitchDisabled));

	const cards = $derived([
		{
			name: 'System Users',
			value: data.stats.totalUsers,
			icon: Users,
			color: 'text-sky-400'
		},
		{
			name: 'Projects',
			value: data.stats.totalProjects,
			icon: Package,
			color: 'text-amber-400'
		},
		{
			name: 'Telemetry Runs',
			value: data.stats.totalSessions,
			icon: Activity,
			color: 'text-emerald-400'
		},
		{
			name: 'Log Records',
			value: data.stats.totalLogs,
			icon: BarChart3,
			color: 'text-zinc-300'
		}
	]);
</script>

<svelte:head>
	<title>Admin Console | IsItFun Lab</title>
</svelte:head>

<main class="mx-auto mt-8 w-full max-w-7xl flex-1 px-6 pb-24 lg:px-12">
	<div class="mb-8 border-b border-zinc-800/80 pb-5">
		<span class="font-mono text-[11px] font-bold tracking-wider text-emerald-400 uppercase">
			ADMIN // INFRASTRUCTURE
		</span>
		<h1 class="mt-1 text-2xl font-extrabold tracking-tight text-zinc-100">System Diagnostics</h1>
	</div>

	<!-- Metric Cards -->
	<div class="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
		{#each cards as card (card.name)}
			<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
				<div class="flex items-center justify-between">
					<span class="font-mono text-[11px] font-semibold text-zinc-500 uppercase">
						{card.name}
					</span>
					<card.icon class="h-4 w-4 {card.color}" />
				</div>
				<div class="mt-2 font-mono text-2xl font-extrabold text-zinc-100">
					{card.value.toLocaleString()}
				</div>
			</div>
		{/each}
	</div>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
		<!-- Role Distribution Table -->
		<section class="lg:col-span-2">
			<div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70">
				<div class="border-b border-zinc-800 px-6 py-4">
					<h2 class="font-mono text-xs font-bold tracking-wider text-zinc-300 uppercase">
						Role Distribution
					</h2>
				</div>
				<div class="overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead>
							<tr class="border-b border-zinc-800 bg-zinc-950/60 font-mono text-[11px] text-zinc-500 uppercase">
								<th class="px-6 py-3">Role</th>
								<th class="px-6 py-3">Scope</th>
								<th class="px-6 py-3 text-right">Users</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-zinc-800/80">
							{#each data.roleDistribution as item (item.role)}
								<tr class="hover:bg-zinc-950/50">
									<td class="px-6 py-3.5 font-semibold text-zinc-100 capitalize">
										<span class="inline-flex items-center gap-2">
											<span
												class="h-2 w-2 rounded-full {item.role === 'admin'
													? 'bg-emerald-400'
													: 'bg-amber-400'}"
											></span>
											{(item.role || 'user').replace('_', ' ')}
										</span>
									</td>
									<td class="px-6 py-3.5 text-zinc-400">
										{#if item.role === 'admin'}
											Platform administration, health telemetry, and edge kill-switch.
										{:else}
											Playtest build hosting and F8 pin inspection.
										{/if}
									</td>
									<td class="px-6 py-3.5 text-right font-mono font-bold text-zinc-200">
										{item.count}
									</td>
								</tr>
							{:else}
								<tr>
									<td colspan="3" class="p-6 text-center text-xs text-zinc-500 italic">
										No user records found.
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</section>

		<!-- Live Health & Kill-Switch -->
		<section class="space-y-6">
			<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
				<div class="flex items-center justify-between">
					<h2 class="font-mono text-xs font-bold tracking-wider text-zinc-300 uppercase">
						Service State
					</h2>
					<span
						class="rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase {data.health?.status ===
						'healthy'
							? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
							: 'border-rose-500/30 bg-rose-500/10 text-rose-300'}"
					>
						{data.health?.status || 'unknown'}
					</span>
				</div>

				<div class="mt-4 space-y-2.5">
					<div class="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
						<div class="flex items-center gap-3">
							<Database class="h-4 w-4 text-amber-400" />
							<div>
								<h4 class="text-xs font-bold text-zinc-200">D1 SQLite Database</h4>
								<span class="font-mono text-[10px] text-zinc-500">isitfun-db</span>
							</div>
						</div>
						<span
							class="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-semibold {data.health?.checks?.db
								? 'bg-emerald-500/10 text-emerald-300'
								: 'bg-rose-500/10 text-rose-300'}"
						>
							<span class="h-1.5 w-1.5 rounded-full {data.health?.checks?.db ? 'bg-emerald-400' : 'bg-rose-400'}"></span>
							{data.health?.checks?.db ? 'Online' : 'Degraded'}
						</span>
					</div>

					<div class="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
						<div class="flex items-center gap-3">
							<HardDrive class="h-4 w-4 text-sky-400" />
							<div>
								<h4 class="text-xs font-bold text-zinc-200">R2 Asset Bucket</h4>
								<span class="font-mono text-[10px] text-zinc-500">GAMES_BUCKET</span>
							</div>
						</div>
						<span
							class="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-semibold {data.health?.checks?.r2
								? 'bg-emerald-500/10 text-emerald-300'
								: 'bg-rose-500/10 text-rose-300'}"
						>
							<span class="h-1.5 w-1.5 rounded-full {data.health?.checks?.r2 ? 'bg-emerald-400' : 'bg-rose-400'}"></span>
							{data.health?.checks?.r2 ? 'Online' : 'Degraded'}
						</span>
					</div>

					<div class="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
						<div class="flex items-center gap-3">
							<Zap class="h-4 w-4 text-amber-400" />
							<div>
								<h4 class="text-xs font-bold text-zinc-200">Edge KV Control</h4>
								<span class="font-mono text-[10px] text-zinc-500">DRIFTER_CONTROL</span>
							</div>
						</div>
						<span
							class="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-semibold {data.health?.checks?.kv
								? 'bg-emerald-500/10 text-emerald-300'
								: 'bg-rose-500/10 text-rose-300'}"
						>
							<span class="h-1.5 w-1.5 rounded-full {data.health?.checks?.kv ? 'bg-emerald-400' : 'bg-rose-400'}"></span>
							{data.health?.checks?.kv ? 'Online' : 'Degraded'}
						</span>
					</div>
				</div>
			</div>

			<div
				class="rounded-xl border p-6 {killSwitchActive
					? 'border-rose-500/50 bg-rose-950/20'
					: 'border-zinc-800 bg-zinc-900/70'}"
			>
				<div class="flex items-start justify-between gap-3">
					<div class="flex items-center gap-2">
						<AlertOctagon class="h-4 w-4 {killSwitchActive ? 'text-rose-400' : 'text-zinc-400'}" />
						<h2 class="font-mono text-xs font-bold tracking-wider text-zinc-200 uppercase">
							Edge Kill-Switch
						</h2>
					</div>
					<span
						class="rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase {killSwitchActive
							? 'bg-rose-600 text-white'
							: 'bg-emerald-500/10 text-emerald-300'}"
					>
						{killSwitchActive ? 'Blocked' : 'Normal'}
					</span>
				</div>

				<p class="mt-2 text-xs leading-relaxed text-zinc-400">
					Halts telemetry ingestion and edge playtest distribution immediately via <code
						class="rounded bg-zinc-950 px-1 py-0.5 font-mono text-[11px] text-zinc-300"
						>DRIFTER_CONTROL</code
					>.
				</p>

				{#if form?.error}
					<p class="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
						{form.error}
					</p>
				{/if}

				<form
					method="POST"
					action="?/toggleKillSwitch"
					class="mt-4"
					use:enhance={() => {
						togglingKillSwitch = true;
						return async ({ update }) => {
							togglingKillSwitch = false;
							await update();
						};
					}}
				>
					<input type="hidden" name="disabled" value={killSwitchActive ? 'false' : 'true'} />
					<button
						type="submit"
						disabled={togglingKillSwitch}
						class="inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-colors disabled:opacity-50 {killSwitchActive
							? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
							: 'bg-rose-600 text-white hover:bg-rose-500'}"
					>
						<Power class="h-3.5 w-3.5" />
						{#if togglingKillSwitch}
							Updating...
						{:else if killSwitchActive}
							Restore Edge Ingestion
						{:else}
							Activate Edge Kill-Switch
						{/if}
					</button>
				</form>
			</div>
		</section>
	</div>
</main>

<Footer />
