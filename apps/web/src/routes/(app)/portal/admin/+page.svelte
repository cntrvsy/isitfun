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
			name: 'Total System Users',
			value: data.stats.totalUsers,
			icon: Users,
			color: 'text-blue-600'
		},
		{
			name: 'Active Projects',
			value: data.stats.totalProjects,
			icon: Package,
			color: 'text-purple-600'
		},
		{
			name: 'Telemetry Sessions',
			value: data.stats.totalSessions,
			icon: Activity,
			color: 'text-pink-600'
		},
		{
			name: 'Log Records',
			value: data.stats.totalLogs,
			icon: BarChart3,
			color: 'text-emerald-600'
		}
	]);
</script>

<svelte:head>
	<title>Admin System Console | IsItFun</title>
</svelte:head>

<main class="mx-auto mt-10 w-full max-w-6xl flex-1 px-6 pb-24 lg:px-8">
	<!-- Page Header -->
	<div class="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
		<div>
			<h1 class="text-2xl font-bold tracking-tight text-slate-900">System Admin Console</h1>
			<p class="mt-1 text-xs text-slate-500">
				Global platform analytics, user role distribution, and system service diagnostics.
			</p>
		</div>
	</div>

	<!-- Stats Grid -->
	<section class="mb-10 grid grid-cols-2 gap-5 lg:grid-cols-4">
		{#each cards as c (c.name)}
			<div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
				<div class="flex items-center justify-between">
					<span class="text-xs font-medium tracking-wider text-slate-500 uppercase">{c.name}</span>
					<c.icon class="h-4 w-4 {c.color}" />
				</div>
				<div class="mt-3 text-2xl font-bold tracking-tight text-slate-900">
					{c.value}
				</div>
			</div>
		{/each}
	</section>

	<div class="grid grid-cols-1 gap-8 lg:grid-cols-3">
		<!-- User Role Breakdown Table -->
		<section class="lg:col-span-2">
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
				<h2 class="text-sm font-bold tracking-wider text-slate-900 uppercase">
					User Accounts & Roles
				</h2>

				<div class="mt-4 overflow-x-auto rounded-xl border border-slate-200">
					<table class="w-full text-left text-xs">
						<thead
							class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500"
						>
							<tr>
								<th class="p-3">Role Profile</th>
								<th class="p-3">Description</th>
								<th class="p-3 text-right">Users</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-slate-100 text-slate-700">
							{#each data.roleDistribution as item (item.role)}
								<tr class="transition-colors hover:bg-slate-50/60">
									<td class="p-3 font-semibold text-slate-900 capitalize">
										<span class="inline-flex items-center gap-1.5">
											<span
												class="h-2 w-2 rounded-full {item.role === 'admin'
													? 'bg-purple-600'
													: item.role === 'game_developer'
														? 'bg-blue-600'
														: 'bg-emerald-600'}"
											></span>
											{(item.role || 'user').replace('_', ' ')}
										</span>
									</td>
									<td class="p-3 text-xs text-slate-500">
										{#if item.role === 'admin'}
											Platform administration and observer metrics.
										{:else if item.role === 'game_developer'}
											Uploads game builds and inspects playtest telemetry.
										{:else}
											Playtester account.
										{/if}
									</td>
									<td class="p-3 text-right font-mono text-xs font-bold text-slate-900">
										{item.count}
									</td>
								</tr>
							{:else}
								<tr>
									<td colspan="3" class="p-6 text-center text-xs text-slate-400 italic">
										No user records found.
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</section>

		<!-- Diagnostics Sidebar -->
		<section class="space-y-6">
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
				<div class="flex items-center justify-between">
					<h2 class="text-sm font-bold tracking-wider text-slate-900 uppercase">Service State</h2>
					<span
						class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase {data.health?.status ===
						'healthy'
							? 'bg-emerald-50 text-emerald-700'
							: 'bg-rose-50 text-rose-700'}"
					>
						{data.health?.status || 'unknown'}
					</span>
				</div>

				<div class="mt-4 space-y-3">
					<div
						class="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
					>
						<div class="flex items-center gap-3">
							<Database class="h-4 w-4 text-purple-600" />
							<div>
								<h4 class="text-xs font-bold text-slate-900">D1 SQLite Database</h4>
								<span class="font-mono text-[10px] text-slate-400">isitfun-db</span>
							</div>
						</div>
						{#if data.health?.checks?.db}
							<span
								class="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
							>
								<span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Online
							</span>
						{:else}
							<span
								class="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700"
							>
								<span class="h-1.5 w-1.5 rounded-full bg-rose-500"></span> Degraded
							</span>
						{/if}
					</div>

					<div
						class="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
					>
						<div class="flex items-center gap-3">
							<HardDrive class="h-4 w-4 text-indigo-600" />
							<div>
								<h4 class="text-xs font-bold text-slate-900">R2 Asset Bucket</h4>
								<span class="font-mono text-[10px] text-slate-400">GAMES_BUCKET</span>
							</div>
						</div>
						{#if data.health?.checks?.r2}
							<span
								class="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
							>
								<span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Online
							</span>
						{:else}
							<span
								class="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700"
							>
								<span class="h-1.5 w-1.5 rounded-full bg-rose-500"></span> Degraded
							</span>
						{/if}
					</div>

					<div
						class="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
					>
						<div class="flex items-center gap-3">
							<Zap class="h-4 w-4 text-amber-600" />
							<div>
								<h4 class="text-xs font-bold text-slate-900">Edge KV Control</h4>
								<span class="font-mono text-[10px] text-slate-400">DRIFTER_CONTROL</span>
							</div>
						</div>
						{#if data.health?.checks?.kv}
							<span
								class="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
							>
								<span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Online
							</span>
						{:else}
							<span
								class="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700"
							>
								<span class="h-1.5 w-1.5 rounded-full bg-rose-500"></span> Degraded
							</span>
						{/if}
					</div>
				</div>
			</div>

			<!-- Emergency Edge Kill-Switch Card -->
			<div
				class="rounded-2xl border p-6 shadow-xs {killSwitchActive
					? 'border-rose-300 bg-rose-50/60'
					: 'border-slate-200 bg-white'}"
			>
				<div class="flex items-start justify-between gap-3">
					<div class="flex items-center gap-2">
						<AlertOctagon
							class="h-4 w-4 {killSwitchActive ? 'text-rose-600' : 'text-slate-500'}"
						/>
						<h2 class="text-sm font-bold tracking-wider text-slate-900 uppercase">
							Emergency Edge Kill-Switch
						</h2>
					</div>
					<span
						class="rounded px-2 py-0.5 text-[10px] font-bold uppercase {killSwitchActive
							? 'bg-rose-600 text-white'
							: 'bg-emerald-50 text-emerald-700'}"
					>
						{killSwitchActive ? 'Triggered (Blocked)' : 'Normal'}
					</span>
				</div>

				<p class="mt-2 text-xs leading-relaxed text-slate-600">
					Halts telemetry ingestion and edge playtest distribution immediately via
					<code class="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]"
						>DRIFTER_CONTROL</code
					>.
				</p>

				{#if form?.error}
					<p class="mt-3 rounded-lg bg-rose-100 px-3 py-2 text-xs font-medium text-rose-800">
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
						class="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all disabled:opacity-50 {killSwitchActive
							? 'bg-emerald-600 text-white hover:bg-emerald-700'
							: 'bg-rose-600 text-white hover:bg-rose-700'}"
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
