<script lang="ts">
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import CreateProjectModal from '#lib/components/dashboard/CreateProjectModal.svelte';
	import UploadModal from '#lib/components/dashboard/UploadModal.svelte';
	import OnboardingTourModal from '#lib/components/dashboard/OnboardingTourModal.svelte';
	import TeamManagementModal from '#lib/components/dashboard/TeamManagementModal.svelte';
	import CreateOrgModal from '#lib/components/dashboard/CreateOrgModal.svelte';
	import ProjectCard from '#lib/components/dashboard/ProjectCard.svelte';
	import SdkIntegrationTabs from '#lib/components/dashboard/SdkIntegrationTabs.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import {
		Plus,
		BarChart3,
		HardDrive,
		Activity,
		Settings,
		Sparkles,
		CheckCircle2
	} from '@lucide/svelte';
	import { onMount } from 'svelte';

	let { data } = $props();

	// Modal & Navigation States
	let showCreateModal = $state(false);
	let selectedProjectId = $state('');
	let showUploadModal = $state(false);
	let showOnboardingModal = $state(false);
	let origin = $state('https://isitfun.frstudios.co.ke');

	// Multi-tenancy States
	let selectedWorkspaceId = $state('');
	const personalOrg = $derived(
		data.organizations.find((o: any) => o.type === 'personal') || data.organizations[0]
	);

	const showJoinedBanner = $derived(page.url.searchParams.get('joined') === '1');

	$effect(() => {
		const orgParam = page.url.searchParams.get('org');
		if (orgParam && data.organizations.some((o) => o.id === orgParam)) {
			selectedWorkspaceId = orgParam;
		} else if (
			(!selectedWorkspaceId || !data.organizations.some((o) => o.id === selectedWorkspaceId)) &&
			personalOrg
		) {
			selectedWorkspaceId = personalOrg.id;
		}
	});

	function selectWorkspace(orgId: string) {
		selectedWorkspaceId = orgId;
		goto(`${resolve('/(app)/portal/dashboard')}?org=${encodeURIComponent(orgId)}`, {
			replace: true
		});
	}

	let showCreateOrgModal = $state(false);
	let showOrgSettings = $state(false);

	// Derived Workspace Variables
	const activeOrg = $derived(
		data.organizations.find((o) => o.id === selectedWorkspaceId) || personalOrg
	);

	const activeWorkspaceProjects = $derived(
		data.projects.filter((p) => p.organizationId === selectedWorkspaceId)
	);

	// Workspace aggregated storage & session counts
	const workspaceStorageUsedBytes = $derived(
		activeWorkspaceProjects.reduce((acc, p) => {
			const quotaStorage = p.projectQuotas?.[0]?.storageBytesUsed || 0;
			return acc + quotaStorage;
		}, 0)
	);
	const workspaceStorageUsedMB = $derived(
		Math.round((workspaceStorageUsedBytes / (1024 * 1024)) * 10) / 10
	);
	const workspaceStorageMaxMB = $derived(
		activeOrg ? (activeOrg.tier === 'team' ? 20480 : 500) : 500
	);
	const workspaceStoragePercent = $derived(
		Math.min(100, Math.round((workspaceStorageUsedMB / workspaceStorageMaxMB) * 100))
	);
	const workspaceTotalSessions = $derived(
		activeWorkspaceProjects.reduce((acc, p) => acc + (p.stats?.totalSessions || 0), 0)
	);

	onMount(() => {
		if (typeof window !== 'undefined') {
			origin = window.location.origin;
		}
	});

	function handleOpenUpload(projectId: string) {
		selectedProjectId = projectId;
		showUploadModal = true;
	}

	const selectedProject = $derived(data.projects.find((p) => p.id === selectedProjectId));
	const selectedProjectTier = $derived(
		selectedProject?.tier === 'pro' || activeOrg?.tier === 'team'
			? 'pro'
			: selectedProject?.tier || 'free'
	);
</script>

<svelte:head>
	<title>Developer Portal | Is It Fun?</title>
	<meta
		name="description"
		content="Manage your playtests, upload game files, and review user satisfaction and telemetry."
	/>
</svelte:head>

<!-- Main Content Area -->
<main class="mx-auto mt-8 w-full max-w-7xl flex-1 px-6 pb-24 lg:px-12">
	{#if showJoinedBanner}
		<div
			class="mb-6 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
		>
			<CheckCircle2 class="h-4 w-4 shrink-0 text-emerald-600" />
			<span>You have joined the team workspace! Switch workspaces below if needed.</span>
		</div>
	{/if}

	<!-- Workspace Switcher Ribbon -->
	<div
		class="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-5"
	>
		<div class="flex items-center gap-3">
			<span class="text-xs font-semibold text-slate-500">Workspace</span>
			<div class="relative">
				<select
					value={selectedWorkspaceId}
					onchange={(e) => selectWorkspace(e.currentTarget.value)}
					class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-xs transition-all focus:border-purple-600 focus:outline-none"
				>
					{#each data.organizations as org (org.id)}
						<option value={org.id}>
							{(org as any).type === 'personal' ? '👤 Personal Workspace' : `🏢 ${org.name}`} ({org.tier ===
							'team'
								? 'Team Plan'
								: 'Free'})
						</option>
					{/each}
				</select>
			</div>
		</div>

		<div class="flex items-center gap-2">
			<button
				onclick={() => (showOnboardingModal = true)}
				class="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50/70 px-3 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100"
			>
				<Sparkles class="h-3.5 w-3.5" /> Onboarding Tour
			</button>
			<button
				onclick={() => (showCreateOrgModal = true)}
				class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
			>
				<Plus class="h-3.5 w-3.5" /> New Team
			</button>
			{#if activeOrg && (activeOrg as any).type !== 'personal'}
				<button
					onclick={() => (showOrgSettings = !showOrgSettings)}
					class="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-800 hover:bg-purple-100"
				>
					<Settings class="h-3.5 w-3.5" /> Team Settings
				</button>
			{/if}
		</div>
	</div>

	<!-- Team Settings View -->
	{#if activeOrg}
		<TeamManagementModal
			{activeOrg}
			userId={data.user?.id}
			show={showOrgSettings}
			onClose={() => (showOrgSettings = false)}
		/>
	{/if}

	<!-- Overview Header -->
	<div class="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
		<div>
			<h1 class="text-2xl font-bold tracking-tight text-slate-900">
				{activeOrg ? `${activeOrg.name} Overview` : 'Developer Dashboard'}
			</h1>
			<p class="mt-1 text-xs text-slate-500">
				Manage game uploads, generate playtest links, and analyze player sentiment telemetry.
			</p>
		</div>

		<div class="flex items-center gap-3">
			<button
				onclick={() => (showCreateModal = true)}
				class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-slate-800"
			>
				<Plus class="h-3.5 w-3.5" /> New Project
			</button>
		</div>
	</div>

	<!-- Metrics Cards -->
	<div class="mb-10 grid grid-cols-1 gap-5 sm:grid-cols-3">
		<div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
			<div class="flex items-center justify-between">
				<span class="text-xs font-medium tracking-wider text-slate-500 uppercase"
					>Active Builds</span
				>
				<Activity class="h-4 w-4 text-purple-600" />
			</div>
			<div class="mt-3 text-2xl font-bold tracking-tight text-slate-900">
				{activeWorkspaceProjects.length}
			</div>
		</div>

		<div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
			<div class="flex items-center justify-between">
				<span class="text-xs font-medium tracking-wider text-slate-500 uppercase"
					>Storage Usage</span
				>
				<HardDrive class="h-4 w-4 text-indigo-600" />
			</div>
			<div class="mt-3 flex items-baseline gap-1.5">
				<span class="text-2xl font-bold tracking-tight text-slate-900"
					>{workspaceStorageUsedMB} MB</span
				>
				<span class="text-xs font-medium text-slate-400">/ {workspaceStorageMaxMB} MB</span>
			</div>
			<div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
				<div
					class="h-full rounded-full bg-purple-600 transition-all duration-300"
					style="width: {workspaceStoragePercent}%"
				></div>
			</div>
		</div>

		<div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
			<div class="flex items-center justify-between">
				<span class="text-xs font-medium tracking-wider text-slate-500 uppercase"
					>Total Sessions</span
				>
				<BarChart3 class="h-4 w-4 text-emerald-600" />
			</div>
			<div class="mt-3 text-2xl font-bold tracking-tight text-slate-900">
				{workspaceTotalSessions}
			</div>
		</div>
	</div>

	<!-- Projects Section -->
	<section>
		<div class="mb-5 flex items-center justify-between">
			<h2 class="text-base font-bold tracking-tight text-slate-900">
				Projects ({activeWorkspaceProjects.length})
			</h2>
		</div>

		{#if activeWorkspaceProjects.length === 0}
			<div
				class="rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center shadow-xs"
			>
				<p class="text-sm font-semibold text-slate-800">No projects in this workspace yet</p>
				<p class="mt-1 text-xs text-slate-500">
					Create your first playtest project to upload builds and collect telemetry.
				</p>
				<button
					onclick={() => (showCreateModal = true)}
					class="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
				>
					<Plus class="h-3.5 w-3.5" /> New Project
				</button>
			</div>
		{:else}
			<div class="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
				{#each activeWorkspaceProjects as project (project.id)}
					<ProjectCard {project} orgTier={activeOrg?.tier} onUpload={handleOpenUpload} />
				{/each}
			</div>
		{/if}

		<!-- Telemetry & SDK Integration Guide -->
		<SdkIntegrationTabs {origin} />
	</section>
</main>

<Footer />

<!-- Modals -->
<CreateProjectModal bind:show={showCreateModal} organizationId={selectedWorkspaceId} />

<UploadModal
	bind:show={showUploadModal}
	projectId={selectedProjectId}
	isFree={selectedProjectTier === 'free'}
/>

<CreateOrgModal
	show={showCreateOrgModal}
	onClose={() => (showCreateOrgModal = false)}
	onCreated={(newOrgId) => selectWorkspace(newOrgId)}
/>

<OnboardingTourModal isOpen={showOnboardingModal} onClose={() => (showOnboardingModal = false)} />
