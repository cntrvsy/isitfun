<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Check, Trash2, Copy, Lock, Globe, Pin, ArrowUpRight, Upload } from '@lucide/svelte';

	interface Project {
		id: string;
		name: string;
		requireKey?: boolean;
		defaultKey?: string | null;
		activeBuildVersion?: string | null;
		stats?: {
			totalSessions: number;
			totalPins: number;
			funPercent: number | null;
			crashCount: number;
		};
	}

	interface Props {
		project: Project;
	}

	let { project }: Props = $props();

	const isKeyGated = $derived(project.requireKey ?? Boolean(project.defaultKey));
	const hasBuild = $derived(Boolean(project.activeBuildVersion));
	const crashCount = $derived(project.stats?.crashCount ?? 0);
	const projectConsoleHref = $derived(resolve('/(app)/portal/projects/[id]', { id: project.id }));

	let isDeleting = $state(false);
	let isCopied = $state(false);

	function handleCopy() {
		const origin = typeof window !== 'undefined' ? window.location.origin : '';
		const baseUrl = `${origin}/play/${project.id}`;
		const playUrl =
			isKeyGated && project.defaultKey
				? `${baseUrl}?key=${encodeURIComponent(project.defaultKey)}`
				: baseUrl;

		navigator.clipboard.writeText(playUrl).then(() => {
			isCopied = true;
			setTimeout(() => {
				isCopied = false;
			}, 2000);
		});
	}
</script>

<article
	class="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/75 p-5 transition-colors hover:border-zinc-700"
>
	<div>
		<div class="mb-4 flex items-start justify-between gap-3">
			<div class="min-w-0">
				<h3 class="truncate text-base font-bold tracking-tight text-zinc-100">
					<a href={projectConsoleHref} class="transition-colors hover:text-amber-400">
						{project.name}
					</a>
				</h3>
				<div class="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-500">
					<span>{project.id}</span>
					{#if project.activeBuildVersion}
						<span
							class="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-300"
						>
							{project.activeBuildVersion}
						</span>
					{:else}
						<span
							class="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-500"
						>
							NO BUILD
						</span>
					{/if}
					{#if crashCount > 0}
						<span
							class="rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300"
						>
							{crashCount} crash{crashCount === 1 ? '' : 'es'}
						</span>
					{/if}
				</div>
			</div>

			{#if isKeyGated}
				<span
					class="inline-flex shrink-0 items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300 uppercase"
				>
					<Lock class="h-2.5 w-2.5" /> Key-Gated
				</span>
			{:else}
				<span
					class="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 uppercase"
				>
					<Globe class="h-2.5 w-2.5" /> Public
				</span>
			{/if}
		</div>

		<!-- Telemetry Readouts -->
		<div class="mb-5 grid grid-cols-3 gap-2">
			<div class="rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-2.5">
				<span class="block font-mono text-[10px] text-zinc-500 uppercase">Pins</span>
				<span
					class="mt-0.5 inline-flex items-center gap-1 font-mono text-sm font-bold text-amber-400"
				>
					<Pin class="h-3 w-3" />
					{project.stats?.totalPins ?? 0}
				</span>
			</div>
			<div class="rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-2.5">
				<span class="block font-mono text-[10px] text-zinc-500 uppercase">Fun</span>
				<span class="mt-0.5 block font-mono text-sm font-bold text-emerald-400">
					{project.stats?.funPercent !== null && project.stats?.funPercent !== undefined
						? `${project.stats.funPercent}%`
						: '—'}
				</span>
			</div>
			<div class="rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-2.5">
				<span class="block font-mono text-[10px] text-zinc-500 uppercase">Runs</span>
				<span class="mt-0.5 block font-mono text-sm font-bold text-zinc-200">
					{project.stats?.totalSessions ?? 0}
				</span>
			</div>
		</div>
	</div>

	<div class="flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-3.5">
		<div class="flex flex-wrap items-center gap-1.5">
			{#if !hasBuild}
				<a
					href="{projectConsoleHref}?tab=builds"
					class="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
				>
					<Upload class="h-3.5 w-3.5" /> Upload .zip
				</a>
				<a
					href={projectConsoleHref}
					class="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
				>
					Open <ArrowUpRight class="h-3.5 w-3.5" />
				</a>
			{:else}
				<a
					href={projectConsoleHref}
					class="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
				>
					Open <ArrowUpRight class="h-3.5 w-3.5" />
				</a>
				<a
					href="{projectConsoleHref}?tab=builds"
					class="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
				>
					<Upload class="h-3 w-3" /> Builds
				</a>
				<button
					type="button"
					onclick={handleCopy}
					class="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
					aria-label="Copy playtest link"
				>
					{#if isCopied}
						<Check class="h-3 w-3 text-emerald-400" /> Copied
					{:else}
						<Copy class="h-3 w-3 text-zinc-500" /> Link
					{/if}
				</button>
			{/if}
		</div>

		<form
			method="POST"
			action="?/deleteProject"
			use:enhance={({ cancel }) => {
				if (!confirm(`Delete "${project.name}" and all builds, pins, and telemetry?`)) {
					cancel();
					return;
				}
				isDeleting = true;
				return async ({ update }) => {
					isDeleting = false;
					await update();
				};
			}}
		>
			<input type="hidden" name="id" value={project.id} />
			<button
				type="submit"
				disabled={isDeleting}
				class="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-50"
				aria-label="Delete project"
			>
				<Trash2 class="h-3.5 w-3.5" />
			</button>
		</form>
	</div>
</article>
