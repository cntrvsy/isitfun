<script lang="ts">
	import CreateProjectModal from '#lib/components/dashboard/CreateProjectModal.svelte';
	import ProjectCard from '#lib/components/dashboard/ProjectCard.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import { Plus, Pin, Activity, FolderGit2 } from '@lucide/svelte';

	let { data } = $props();

	let showCreateModal = $state(false);

	const totalPins = $derived(
		data.projects.reduce((acc, p) => acc + (p.stats?.totalPins || 0), 0)
	);
	const totalSessions = $derived(
		data.projects.reduce((acc, p) => acc + (p.stats?.totalSessions || 0), 0)
	);
</script>

<svelte:head>
	<title>Projects — IsItFun</title>
	<meta
		name="description"
		content="Manage browser builds, inspect playtest pins, and compare versions."
	/>
</svelte:head>

<main class="mx-auto mt-8 w-full max-w-7xl flex-1 px-6 pb-24 lg:px-12">
	<!-- Header & Action -->
	<div
		class="mb-8 flex flex-col justify-between gap-4 border-b border-zinc-800/80 pb-6 sm:flex-row sm:items-center"
	>
		<div>
			<h1 class="text-2xl font-extrabold tracking-tight text-zinc-100">Projects</h1>
			<p class="mt-1 text-sm text-zinc-400">
				Manage browser builds, inspect playtest pins, and compare versions.
			</p>
		</div>

		<button
			type="button"
			onclick={() => (showCreateModal = true)}
			class="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
		>
			<Plus class="h-4 w-4" /> New Project
		</button>
	</div>

	{#if data.projects.length > 0}
		<!-- Compact Summary Telemetry Strip -->
		<div class="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
			<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
				<div class="flex items-center justify-between">
					<span class="font-mono text-[11px] text-zinc-500 uppercase">Projects</span>
					<FolderGit2 class="h-4 w-4 text-zinc-400" />
				</div>
				<div class="mt-2 font-mono text-2xl font-bold text-zinc-100">
					{data.projects.length}
				</div>
			</div>

			<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
				<div class="flex items-center justify-between">
					<span class="font-mono text-[11px] text-zinc-500 uppercase">Captured Pins</span>
					<Pin class="h-4 w-4 text-amber-400" />
				</div>
				<div class="mt-2 font-mono text-2xl font-bold text-amber-400">
					{totalPins}
				</div>
			</div>

			<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
				<div class="flex items-center justify-between">
					<span class="font-mono text-[11px] text-zinc-500 uppercase">Playtest Runs</span>
					<Activity class="h-4 w-4 text-emerald-400" />
				</div>
				<div class="mt-2 font-mono text-2xl font-bold text-emerald-400">
					{totalSessions}
				</div>
			</div>
		</div>
	{/if}

	<!-- Projects Grid -->
	<section>
		{#if data.projects.length === 0}
			<div
				class="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-16 text-center"
			>
				<p class="text-base font-bold text-zinc-100">No projects yet</p>
				<p class="mx-auto mt-1.5 max-w-md text-sm text-zinc-400">
					Create your first project to upload a zipped browser build and start collecting
					playtest pins and build comparisons.
				</p>
				<button
					type="button"
					onclick={() => (showCreateModal = true)}
					class="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-amber-300"
				>
					<Plus class="h-3.5 w-3.5" /> New Project
				</button>
			</div>
		{:else}
			<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
				{#each data.projects as project (project.id)}
					<ProjectCard {project} />
				{/each}
			</div>
		{/if}
	</section>
</main>

<Footer />

<CreateProjectModal bind:show={showCreateModal} />
