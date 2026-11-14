<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { renderSnippet } from '@tanstack/svelte-table';
	import {
		ArrowLeft,
		BarChart2,
		Upload,
		Key,
		Code2,
		Settings,
		Copy,
		Check,
		Play,
		Sparkles,
		Lock,
		Globe,
		Trash2,
		Download,
		Terminal,
		Rocket,
		Plus,
		FileArchive,
		ArrowRightLeft,
		AlertTriangle,
		Power,
		CheckCircle2,
		XCircle
	} from '@lucide/svelte';
	import { UploadManager } from '#lib/client/uploader.js';
	import PlaytestChart from '#lib/components/charts/PlaytestChart.svelte';
	import DataTable from '#lib/components/ui/DataTable.svelte';
	import ConsoleInspectorModal from '#lib/components/dashboard/ConsoleInspectorModal.svelte';
	import SdkIntegrationTabs from '#lib/components/dashboard/SdkIntegrationTabs.svelte';

	let { data, form } = $props();

	type TabId = 'analytics' | 'builds' | 'access' | 'sdk' | 'settings';
	type SessionRow = (typeof data.sessions)[number];

	const activeTab = $derived.by<TabId>(() => {
		const tab = page.url.searchParams.get('tab');
		if (tab === 'builds' || tab === 'access' || tab === 'sdk' || tab === 'settings') {
			return tab;
		}
		return 'analytics';
	});

	const isFree = $derived(data.effectiveTier === 'free');
	const canAdmin = $derived(
		data.myRole === 'owner' ||
			data.myRole === 'admin' ||
			data.project.userId === data.user?.id ||
			data.user?.role === 'admin'
	);

	const activeKeys = $derived((data.accessKeys || []).filter((k) => k.isActive));
	let selectedShareKey = $state('');
	let copiedPlayLink = $state(false);
	let copiedKeyId = $state<string | null>(null);
	let copiedUrlKeyId = $state<string | null>(null);

	let showInspectorModal = $state(false);
	let inspectedSessionId = $state('');

	// Upload state for Builds tab
	let isDragging = $state(false);
	let isUploading = $state(false);
	let uploadProgress = $state(0);
	let uploadStatus = $state('');
	let uploadError = $state<string | null>(null);
	let uploadSuccess = $state<string | null>(null);
	let fileInputEl = $state<HTMLInputElement | null>(null);

	// Form loading & Danger Zone state
	let busyAction = $state<string | null>(null);
	let renameValue = $state('');
	let targetOrgId = $state('');
	let deleteConfirmText = $state('');

	$effect(() => {
		if (!selectedShareKey || !activeKeys.some((k) => k.code === selectedShareKey)) {
			selectedShareKey = data.defaultKey || activeKeys[0]?.code || '';
		}
	});

	$effect(() => {
		renameValue = data.project.name;
	});

	const transferableOrgs = $derived(
		(data.organizations || []).filter(
			(o) =>
				o.organization.id !== data.project.organizationId &&
				(o.role === 'owner' || o.role === 'admin')
		)
	);

	$effect(() => {
		if (!targetOrgId && transferableOrgs.length > 0) {
			targetOrgId = transferableOrgs[0].organization.id;
		}
	});

	const shareablePlayUrl = $derived.by(() => {
		const base = `${data.origin}/play/${data.project.id}`;
		if (data.requireKey && selectedShareKey) {
			return `${base}?key=${encodeURIComponent(selectedShareKey)}`;
		}
		return base;
	});

	function selectTab(tab: TabId) {
		const base = resolve('/(app)/portal/projects/[id]', { id: data.project.id });
		const href = tab === 'analytics' ? base : `${base}?tab=${tab}`;
		goto(href, { replace: true });
	}

	async function copyText(text: string, onDone: () => void) {
		try {
			await navigator.clipboard.writeText(text);
			onDone();
		} catch (err) {
			console.error('Copy failed:', err);
		}
	}

	function handleCopyMainLink() {
		copyText(shareablePlayUrl, () => {
			copiedPlayLink = true;
			setTimeout(() => (copiedPlayLink = false), 2000);
		});
	}

	function handleCopyKeyCode(id: string, code: string) {
		copyText(code, () => {
			copiedKeyId = id;
			setTimeout(() => (copiedKeyId = null), 2000);
		});
	}

	function handleCopyKeyUrl(id: string, code: string) {
		const url = `${data.origin}/play/${data.project.id}?key=${encodeURIComponent(code)}`;
		copyText(url, () => {
			copiedUrlKeyId = id;
			setTimeout(() => (copiedUrlKeyId = null), 2000);
		});
	}

	function openInspector(sessionId: string) {
		inspectedSessionId = sessionId;
		showInspectorModal = true;
	}

	async function startZipUpload(file: File | undefined) {
		if (!file) return;
		if (!file.name.toLowerCase().endsWith('.zip')) {
			uploadError = 'Please select a .zip archive containing your WebGL/HTML5 build (with index.html).';
			return;
		}

		isUploading = true;
		uploadProgress = 0;
		uploadStatus = 'Preparing upload...';
		uploadError = null;
		uploadSuccess = null;

		const manager = new UploadManager({
			projectId: data.project.id,
			isFree,
			onProgress: (progress, count, total, currentFile) => {
				uploadProgress = progress;
				uploadStatus = currentFile
					? `Uploading ${currentFile} (${count}/${total})`
					: 'Uploading...';
			},
			onSuccess: async (total) => {
				isUploading = false;
				uploadProgress = 100;
				uploadStatus = 'Build published!';
				uploadSuccess = `Uploaded "${file.name}" (${total} files) and published it as your live build.`;
				if (fileInputEl) fileInputEl.value = '';
				await invalidateAll();
			},
			onError: (msg) => {
				isUploading = false;
				uploadError = msg || 'Upload failed.';
			}
		});

		await manager.uploadZip(file);
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		isDragging = false;
		const file = e.dataTransfer?.files?.[0];
		void startZipUpload(file);
	}

	function formatBytes(bytes: number | null | undefined): string {
		if (!bytes || bytes <= 0) return '0 B';
		const units = ['B', 'KB', 'MB', 'GB'];
		let val = bytes;
		let idx = 0;
		while (val >= 1024 && idx < units.length - 1) {
			val /= 1024;
			idx++;
		}
		return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
	}

	function formatDuration(sec: number | null | undefined): string {
		const total = Math.max(0, Math.round(sec || 0));
		const m = Math.floor(total / 60);
		const s = total % 60;
		return m > 0 ? `${m}m ${s}s` : `${s}s`;
	}

	function formatDate(val: string | Date | null | undefined): string {
		if (!val) return '—';
		const d = new Date(val);
		if (Number.isNaN(d.getTime())) return '—';
		return d.toLocaleString(undefined, {
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	// Analytics summary KPIs
	const sessions = $derived(data.sessions || []);
	const crashCount = $derived(sessions.filter((s) => s.hasCrashed).length);
	const crashFreeRate = $derived(
		sessions.length > 0
			? `${Math.round(((sessions.length - crashCount) / sessions.length) * 100)}%`
			: '—'
	);
	const avgFps = $derived.by(() => {
		const valid = sessions.filter((s) => typeof s.avgFps === 'number' && s.avgFps > 0);
		if (valid.length === 0) return '—';
		const sum = valid.reduce((acc, s) => acc + (s.avgFps || 0), 0);
		return `${Math.round(sum / valid.length)} FPS`;
	});
	const sentimentRatio = $derived.by(() => {
		const rated = sessions.filter((s) => Boolean(s.sentiment));
		if (rated.length === 0) return '—';
		const positive = rated.filter((s) => s.sentiment === 'fun').length;
		return `${positive}/${rated.length} Fun`;
	});

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const sessionColumns: any[] = [
		{
			id: 'session',
			accessorFn: (row: SessionRow) =>
				`${row.browserInfo || ''} ${row.gpuRenderer || ''} ${row.userComment || ''}`,
			header: 'Player & Environment',
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			cell: (info: any) => renderSnippet(sessionEnvCell, info.row.original)
		},
		{
			accessorKey: 'createdAt',
			header: 'Played',
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			cell: (info: any) => renderSnippet(sessionDateCell, info.row.original)
		},
		{
			accessorKey: 'duration',
			header: 'Duration / Events',
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			cell: (info: any) => renderSnippet(sessionMetricsCell, info.row.original)
		},
		{
			accessorKey: 'hasCrashed',
			header: 'Health & Feedback',
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			cell: (info: any) => renderSnippet(sessionStatusCell, info.row.original)
		},
		{
			id: 'actions',
			header: 'Actions',
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			cell: (info: any) => renderSnippet(sessionActionsCell, info.row.original)
		}
	];

	const backHref = $derived(
		data.project.organizationId
			? `${resolve('/(app)/portal/dashboard')}?org=${encodeURIComponent(data.project.organizationId)}`
			: resolve('/(app)/portal/dashboard')
	);
</script>

<svelte:head>
	<title>{data.project.name} — Project Console | IsItFun</title>
</svelte:head>

{#snippet sessionEnvCell(session: SessionRow)}
	<div class="max-w-xs">
		<div class="truncate text-xs font-semibold text-slate-900">
			{session.browserInfo || 'Unknown Browser'}
		</div>
		{#if session.gpuRenderer}
			<div class="truncate text-[11px] text-slate-500">{session.gpuRenderer}</div>
		{/if}
		{#if session.userComment}
			<p class="mt-1 line-clamp-2 rounded bg-purple-50 px-2 py-0.5 text-[11px] text-purple-900">
				“{session.userComment}”
			</p>
		{/if}
	</div>
{/snippet}

{#snippet sessionDateCell(session: SessionRow)}
	<span class="text-xs text-slate-600">{formatDate(session.createdAt)}</span>
{/snippet}

{#snippet sessionMetricsCell(session: SessionRow)}
	<div class="text-xs">
		<span class="font-semibold text-slate-900">{formatDuration(session.duration)}</span>
		<span class="text-slate-400"> · </span>
		<span class="text-slate-600">{session.logCount ?? 0} logs</span>
		{#if session.avgFps}
			<div class="text-[11px] text-slate-500">{Math.round(session.avgFps)} avg FPS</div>
		{/if}
	</div>
{/snippet}

{#snippet sessionStatusCell(session: SessionRow)}
	<div class="flex flex-wrap items-center gap-1.5">
		{#if session.hasCrashed}
			<span
				class="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700"
			>
				Crashed
			</span>
		{:else}
			<span
				class="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
			>
				Stable
			</span>
		{/if}
		{#if session.sentiment === 'fun'}
			<span class="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
				Fun
			</span>
		{:else if session.sentiment === 'neutral'}
			<span class="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
				Neutral
			</span>
		{:else if session.sentiment === 'unfun'}
			<span class="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
				Unfun
			</span>
		{/if}
	</div>
{/snippet}

{#snippet sessionActionsCell(session: SessionRow)}
	<div class="flex items-center gap-2">
		<button
			type="button"
			onclick={() => openInspector(session.id)}
			class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
		>
			<Terminal class="h-3.5 w-3.5 text-purple-600" /> Inspect
		</button>
		<form
			method="POST"
			action="?/deleteSession"
			use:enhance={() => {
				busyAction = `deleteSession:${session.id}`;
				return async ({ update }) => {
					busyAction = null;
					await update();
				};
			}}
		>
			<input type="hidden" name="sessionId" value={session.id} />
			<button
				type="submit"
				disabled={busyAction === `deleteSession:${session.id}`}
				aria-label="Delete session"
				class="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
			>
				<Trash2 class="h-3.5 w-3.5" />
			</button>
		</form>
	</div>
{/snippet}

<div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
	<!-- Breadcrumb & Header -->
	<div class="mb-6">
		<a
			href={backHref}
			class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-900"
		>
			<ArrowLeft class="h-3.5 w-3.5" />
			Back to {data.organization?.name || 'Workspace'}
		</a>

		<div class="mt-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
			<div>
				<div class="flex flex-wrap items-center gap-2.5">
					<h1 class="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
						{data.project.name}
					</h1>
					{#if isFree}
						<span
							class="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-slate-600 uppercase"
						>
							Free Tier
						</span>
					{:else}
						<span
							class="rounded-md border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-purple-700 uppercase"
						>
							{data.effectiveTier === 'team' ? 'Team Studio' : 'Pro Pass'}
						</span>
					{/if}
					{#if data.requireKey}
						<span
							class="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800"
						>
							<Lock class="h-3 w-3" /> Key-Gated
						</span>
					{:else}
						<span
							class="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800"
						>
							<Globe class="h-3 w-3" /> Public Playtest
						</span>
					{/if}
				</div>
				<p class="mt-1 text-xs text-slate-500">
					Project ID: <code class="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700"
						>{data.project.id}</code
					>
					{#if data.organization?.name}
						· Workspace: <span class="font-medium text-slate-700">{data.organization.name}</span>
					{/if}
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				<button
					type="button"
					onclick={handleCopyMainLink}
					class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-all hover:bg-slate-50"
				>
					{#if copiedPlayLink}
						<Check class="h-3.5 w-3.5 text-emerald-600" /> Copied Link
					{:else}
						<Copy class="h-3.5 w-3.5 text-slate-400" />
						{data.requireKey ? 'Copy Invite Link' : 'Copy Public Link'}
					{/if}
				</button>

				<a
					href="/play/{data.project.id}"
					target="_blank"
					rel="external noopener noreferrer"
					class="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-slate-800"
				>
					<Play class="h-3.5 w-3.5 fill-current" /> Playtest Now
				</a>

				{#if isFree && canAdmin}
					<form
						method="POST"
						action="?/upgradeProject"
						use:enhance={() => {
							busyAction = 'upgradeProject';
							return async ({ result, update }) => {
								busyAction = null;
								if (
									result.type === 'success' &&
									result.data &&
									typeof result.data === 'object' &&
									'redirectUrl' in result.data &&
									typeof result.data.redirectUrl === 'string'
								) {
									window.location.href = result.data.redirectUrl;
									return;
								}
								await update();
							};
						}}
					>
						<button
							type="submit"
							disabled={busyAction === 'upgradeProject'}
							class="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-purple-700 disabled:opacity-50"
						>
							<Sparkles class="h-3.5 w-3.5" />
							{busyAction === 'upgradeProject' ? 'Starting...' : 'Upgrade to Pro'}
						</button>
					</form>
				{/if}
			</div>
		</div>

		{#if data.requireKey && activeKeys.length === 0}
			<div
				class="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center"
			>
				<div>
					<strong>No active access keys:</strong> Key-Gated mode is active, but external testers cannot
					join until you create an access key or switch to Public Playtest mode. Team members always bypass.
				</div>
				<button
					type="button"
					onclick={() => selectTab('access')}
					class="shrink-0 rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
				>
					Configure Access
				</button>
			</div>
		{/if}
	</div>

	{#if form?.error}
		<div
			class="mb-6 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
		>
			<XCircle class="h-4 w-4 shrink-0 text-rose-600" />
			<span>{form.error}</span>
		</div>
	{:else if form?.success}
		<div
			class="mb-6 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
		>
			<CheckCircle2 class="h-4 w-4 shrink-0 text-emerald-600" />
			<span>Changes saved cleanly.</span>
		</div>
	{/if}

	<!-- Tab Navigation -->
	<div class="mb-8 flex gap-1 overflow-x-auto border-b border-slate-200">
		<button
			type="button"
			onclick={() => selectTab('analytics')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-all {activeTab ===
			'analytics'
				? 'border-purple-600 font-bold text-purple-700'
				: 'border-transparent text-slate-500 hover:text-slate-900'}"
		>
			<BarChart2 class="h-4 w-4" /> Analytics ({sessions.length})
		</button>
		<button
			type="button"
			onclick={() => selectTab('builds')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-all {activeTab ===
			'builds'
				? 'border-purple-600 font-bold text-purple-700'
				: 'border-transparent text-slate-500 hover:text-slate-900'}"
		>
			<Upload class="h-4 w-4" /> Builds &amp; Upload ({(data.builds || []).length})
		</button>
		<button
			type="button"
			onclick={() => selectTab('access')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-all {activeTab ===
			'access'
				? 'border-purple-600 font-bold text-purple-700'
				: 'border-transparent text-slate-500 hover:text-slate-900'}"
		>
			<Key class="h-4 w-4" /> Access &amp; Share ({activeKeys.length})
		</button>
		<button
			type="button"
			onclick={() => selectTab('sdk')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-all {activeTab ===
			'sdk'
				? 'border-purple-600 font-bold text-purple-700'
				: 'border-transparent text-slate-500 hover:text-slate-900'}"
		>
			<Code2 class="h-4 w-4" /> SDK Setup
		</button>
		<button
			type="button"
			onclick={() => selectTab('settings')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-all {activeTab ===
			'settings'
				? 'border-purple-600 font-bold text-purple-700'
				: 'border-transparent text-slate-500 hover:text-slate-900'}"
		>
			<Settings class="h-4 w-4" /> Settings
		</button>
	</div>

	<!-- TAB: ANALYTICS -->
	{#if activeTab === 'analytics'}
		<div class="space-y-8">
			<!-- KPI Grid -->
			<div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
				<div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<p class="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
						Recorded Sessions
					</p>
					<p class="mt-2 text-2xl font-extrabold text-slate-900">{sessions.length}</p>
					<p class="mt-1 text-xs text-slate-500">Up to 100 latest runs</p>
				</div>
				<div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<p class="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
						Crash-Free Rate
					</p>
					<p class="mt-2 text-2xl font-extrabold text-emerald-700">{crashFreeRate}</p>
					<p class="mt-1 text-xs text-slate-500">{crashCount} crashes detected</p>
				</div>
				<div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<p class="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
						Average FPS
					</p>
					<p class="mt-2 text-2xl font-extrabold text-slate-900">{avgFps}</p>
					<p class="mt-1 text-xs text-slate-500">Across WebGL sessions</p>
				</div>
				<div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
					<p class="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
						Tester Sentiment
					</p>
					<p class="mt-2 text-2xl font-extrabold text-purple-700">{sentimentRatio}</p>
					<p class="mt-1 text-xs text-slate-500">End-of-run vote</p>
				</div>
			</div>

			<!-- Chart -->
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
				<div class="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
					<div>
						<h2 class="text-base font-bold text-slate-900">Playtest Volume &amp; Stability</h2>
						<p class="text-xs text-slate-500">
							Session activity, log density, and frame telemetry across recent builds.
						</p>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<a
							href="/v1/projects/{data.project.id}/export/csv"
							rel="external"
							download
							class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
						>
							<Download class="h-3.5 w-3.5" /> CSV
						</a>
						<a
							href="/v1/projects/{data.project.id}/export/json"
							rel="external"
							download
							class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
						>
							<Download class="h-3.5 w-3.5" /> JSON
						</a>
						<a
							href="/v1/projects/{data.project.id}/export/zip"
							rel="external"
							download
							class="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100"
						>
							<FileArchive class="h-3.5 w-3.5" /> Full Bundle (ZIP)
						</a>
					</div>
				</div>
				<PlaytestChart {sessions} />
			</div>

			<!-- Sessions DataTable -->
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
				<h2 class="mb-4 text-base font-bold text-slate-900">Playtest Sessions</h2>
				<DataTable
					data={sessions}
					columns={sessionColumns}
					pageSize={10}
					searchPlaceholder="Filter by browser, GPU, or tester feedback..."
				/>
			</div>
		</div>

	<!-- TAB: BUILDS & UPLOAD -->
	{:else if activeTab === 'builds'}
		<div class="grid grid-cols-1 gap-8 lg:grid-cols-3">
			<!-- Upload Dropzone -->
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
				<h2 class="text-base font-bold text-slate-900">Upload New Build</h2>
				<p class="mt-1 text-xs text-slate-500">
					Package your WebGL / HTML5 export as a <code>.zip</code> with <code>index.html</code> at
					the root.
				</p>

				<div
					role="region"
					aria-label="ZIP Upload Dropzone"
					ondragover={(e) => {
						e.preventDefault();
						isDragging = true;
					}}
					ondragleave={() => (isDragging = false)}
					ondrop={handleDrop}
					class="mt-5 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all {isDragging
						? 'border-purple-500 bg-purple-50/70'
						: 'border-slate-300 bg-slate-50/60 hover:border-slate-400'}"
				>
					<Upload class="h-8 w-8 text-purple-600" />
					<p class="mt-3 text-sm font-semibold text-slate-900">Drop game .zip here</p>
					<p class="mt-1 text-xs text-slate-500">
						{isFree ? 'Free limit: 150 MB uncompressed' : 'Pro/Team limit: 1.5 GB uncompressed'}
					</p>

					<input
						bind:this={fileInputEl}
						type="file"
						accept=".zip"
						class="hidden"
						onchange={(e) => {
							const target = e.currentTarget;
							void startZipUpload(target.files?.[0]);
						}}
					/>
					<button
						type="button"
						disabled={isUploading}
						onclick={() => fileInputEl?.click()}
						class="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
					>
						{isUploading ? 'Uploading...' : 'Select .zip File'}
					</button>
				</div>

				{#if isUploading}
					<div class="mt-4 space-y-1.5">
						<div class="flex justify-between text-xs font-medium text-slate-600">
							<span>{uploadStatus}</span>
							<span>{uploadProgress}%</span>
						</div>
						<div class="h-2 w-full overflow-hidden rounded-full bg-slate-100">
							<div
								class="h-full bg-purple-600 transition-all"
								style="width: {uploadProgress}%"
							></div>
						</div>
					</div>
				{/if}

				{#if uploadError}
					<p class="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
						{uploadError}
					</p>
				{/if}

				{#if uploadSuccess}
					<p
						class="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700"
					>
						{uploadSuccess}
					</p>
				{/if}
			</div>

			<!-- Build History List -->
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
				<h2 class="text-base font-bold text-slate-900">Build History</h2>
				<p class="mt-1 text-xs text-slate-500">
					Roll back instantaneously to any previously uploaded WebGL build.
				</p>

				{#if !data.builds || data.builds.length === 0}
					<div
						class="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 py-12 text-center"
					>
						<p class="text-sm font-medium text-slate-600">No builds uploaded yet.</p>
						<p class="mt-1 text-xs text-slate-500">Upload a .zip bundle on the left to deploy.</p>
					</div>
				{:else}
					<div class="mt-5 divide-y divide-slate-100">
						{#each data.builds as build (build.id)}
							<div class="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
								<div>
									<div class="flex flex-wrap items-center gap-2">
										<span class="font-mono text-xs font-bold text-slate-900">
											{build.versionString || `v${build.id.slice(0, 8)}`}
										</span>
										{#if build.isActive}
											<span
												class="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 uppercase"
											>
												Live
											</span>
										{:else}
											<span
												class="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 uppercase"
											>
												Archived
											</span>
										{/if}
										<span class="text-xs text-slate-500">
											{formatBytes(build.totalSizeBytes)}
										</span>
									</div>
									<p class="mt-1 text-xs text-slate-500">
										Uploaded {formatDate(build.uploadedAt)} · ID: {build.id.slice(0, 12)}
									</p>
								</div>

								{#if !build.isActive}
									<form
										method="POST"
										action="?/rollbackBuild"
										use:enhance={() => {
											busyAction = `rollback:${build.id}`;
											return async ({ update }) => {
												busyAction = null;
												await update();
											};
										}}
									>
										<input type="hidden" name="buildId" value={build.id} />
										<input type="hidden" name="totalSizeBytes" value={build.totalSizeBytes || 0} />
										<button
											type="submit"
											disabled={busyAction === `rollback:${build.id}`}
											class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
										>
											<Rocket class="h-3.5 w-3.5 text-purple-600" />
											{busyAction === `rollback:${build.id}` ? 'Publishing...' : 'Set Live'}
										</button>
									</form>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>

	<!-- TAB: ACCESS & SHARE -->
	{:else if activeTab === 'access'}
		<div class="space-y-8">
			<!-- Access Mode Card & Shareable Link -->
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
					<div class="flex items-start justify-between gap-4">
						<div>
							<h2 class="text-base font-bold text-slate-900">Playtest Access Mode</h2>
							<p class="mt-1 text-xs text-slate-500">
								Control whether external testers need an access key or can open your game directly.
								Signed-in project owners &amp; team members always bypass keys.
							</p>
						</div>
						<span
							class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold {data.requireKey
								? 'border-amber-200 bg-amber-50 text-amber-800'
								: 'border-emerald-200 bg-emerald-50 text-emerald-800'}"
						>
							{#if data.requireKey}
								<Lock class="h-3.5 w-3.5" /> Key-Gated
							{:else}
								<Globe class="h-3.5 w-3.5" /> Public
							{/if}
						</span>
					</div>

					<form
						method="POST"
						action="?/toggleAccessMode"
						class="mt-5"
						use:enhance={() => {
							busyAction = 'toggleAccessMode';
							return async ({ update }) => {
								busyAction = null;
								await update();
							};
						}}
					>
						<input type="hidden" name="requireKey" value={data.requireKey ? 'false' : 'true'} />
						<button
							type="submit"
							disabled={busyAction === 'toggleAccessMode'}
							class="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-all disabled:opacity-50 {data.requireKey
								? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
								: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'}"
						>
							{#if data.requireKey}
								<Globe class="h-3.5 w-3.5" /> Switch to Public Playtest (Disable Key Gate)
							{:else}
								<Lock class="h-3.5 w-3.5" /> Enable Key-Gated Playtest (Generate Default Key)
							{/if}
						</button>
					</form>
				</div>

				<!-- Shareable Link Card -->
				<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
					<h2 class="text-base font-bold text-slate-900">Share Playtest Link</h2>
					<p class="mt-1 text-xs text-slate-500">
						{#if data.requireKey}
							Share this URL with testers—it embeds the selected key so they skip the manual code prompt.
						{:else}
							Public mode is active—anyone with this URL can play immediately.
						{/if}
					</p>

					{#if data.requireKey && activeKeys.length > 0}
						<label class="mt-4 block text-xs font-semibold text-slate-600">
							Invite Key
							<select
								bind:value={selectedShareKey}
								class="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900"
							>
								{#each activeKeys as k (k.id)}
									<option value={k.code}>{k.name} ({k.code})</option>
								{/each}
							</select>
						</label>
					{/if}

					<div class="mt-4 flex items-center gap-2">
						<input
							type="text"
							readonly
							value={shareablePlayUrl}
							class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
						/>
						<button
							type="button"
							onclick={handleCopyMainLink}
							class="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
						>
							{#if copiedPlayLink}
								<Check class="h-3.5 w-3.5 text-emerald-400" /> Copied
							{:else}
								<Copy class="h-3.5 w-3.5" /> Copy
							{/if}
						</button>
					</div>
				</div>
			</div>

			<!-- Create Key + Keys Table -->
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
				<h2 class="text-base font-bold text-slate-900">Create Access Key</h2>
				<form
					method="POST"
					action="?/createKey"
					class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4 sm:items-end"
					use:enhance={() => {
						busyAction = 'createKey';
						return async ({ update, formElement }) => {
							busyAction = null;
							await update();
							formElement.reset();
						};
					}}
				>
					<div>
						<label for="key-name" class="block text-xs font-semibold text-slate-600"
							>Key Label</label
						>
						<input
							id="key-name"
							name="name"
							type="text"
							required
							placeholder="Discord Wave 1"
							class="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
						/>
					</div>
					<div>
						<label for="key-max-uses" class="block text-xs font-semibold text-slate-600"
							>Max Uses (Optional)</label
						>
						<input
							id="key-max-uses"
							name="maxUses"
							type="number"
							min="1"
							placeholder="Unlimited"
							class="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
						/>
					</div>
					<div>
						<label for="key-expires" class="block text-xs font-semibold text-slate-600"
							>Expires At (Optional)</label
						>
						<input
							id="key-expires"
							name="expiresAt"
							type="datetime-local"
							class="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
						/>
					</div>
					<button
						type="submit"
						disabled={busyAction === 'createKey'}
						class="inline-flex items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50"
					>
						<Plus class="h-3.5 w-3.5" />
						{busyAction === 'createKey' ? 'Creating...' : 'Generate Key'}
					</button>
				</form>

				<div class="mt-8 overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead>
							<tr class="border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
								<th class="pb-3">Name</th>
								<th class="pb-3">Secret Code</th>
								<th class="pb-3">Uses</th>
								<th class="pb-3">Expires</th>
								<th class="pb-3">Status</th>
								<th class="pb-3 text-right">Actions</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-slate-100">
							{#each data.accessKeys || [] as ak (ak.id)}
								<tr>
									<td class="py-3 font-semibold text-slate-900">{ak.name}</td>
									<td class="py-3">
										<div class="flex items-center gap-2">
											<code class="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-800"
												>{ak.code}</code
											>
											<button
												type="button"
												onclick={() => handleCopyKeyCode(ak.id, ak.code)}
												class="text-slate-400 hover:text-slate-700"
												title="Copy raw code"
											>
												{#if copiedKeyId === ak.id}
													<Check class="h-3.5 w-3.5 text-emerald-600" />
												{:else}
													<Copy class="h-3.5 w-3.5" />
												{/if}
											</button>
											<button
												type="button"
												onclick={() => handleCopyKeyUrl(ak.id, ak.code)}
												class="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
											>
												{copiedUrlKeyId === ak.id ? 'Copied URL' : 'Copy ?key URL'}
											</button>
										</div>
									</td>
									<td class="py-3 text-slate-600">
										{ak.usedCount ?? 0} / {ak.maxUses ?? '∞'}
									</td>
									<td class="py-3 text-slate-500">{formatDate(ak.expiresAt)}</td>
									<td class="py-3">
										{#if ak.isActive}
											<span
												class="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 uppercase"
											>
												Active
											</span>
										{:else}
											<span
												class="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 uppercase"
											>
												Paused
											</span>
										{/if}
									</td>
									<td class="py-3">
										<div class="flex items-center justify-end gap-2">
											<form method="POST" action="?/toggleKey" use:enhance>
												<input type="hidden" name="keyId" value={ak.id} />
												<input type="hidden" name="isActive" value={ak.isActive ? 'false' : 'true'} />
												<button
													type="submit"
													class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
												>
													<Power class="h-3 w-3" />
													{ak.isActive ? 'Pause' : 'Enable'}
												</button>
											</form>
											<form method="POST" action="?/deleteKey" use:enhance>
												<input type="hidden" name="keyId" value={ak.id} />
												<button
													type="submit"
													aria-label="Delete key"
													class="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
												>
													<Trash2 class="h-3.5 w-3.5" />
												</button>
											</form>
										</div>
									</td>
								</tr>
							{:else}
								<tr>
									<td colspan="6" class="py-8 text-center text-slate-500">
										No access keys generated yet.
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</div>

	<!-- TAB: SDK SETUP -->
	{:else if activeTab === 'sdk'}
		<div class="-mt-14">
			<SdkIntegrationTabs origin={data.origin} projectId={data.project.id} />
		</div>

	<!-- TAB: SETTINGS -->
	{:else if activeTab === 'settings'}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<!-- Rename Project -->
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
				<h2 class="text-base font-bold text-slate-900">General Settings</h2>
				<p class="mt-1 text-xs text-slate-500">Update your project display name.</p>
				<form method="POST" action="?/updateProject" class="mt-4 space-y-4" use:enhance>
					<div>
						<label for="project-rename" class="block text-xs font-semibold text-slate-700"
							>Project Name</label
						>
						<input
							id="project-rename"
							name="name"
							type="text"
							required
							bind:value={renameValue}
							class="mt-1 block w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
						/>
					</div>
					<button
						type="submit"
						class="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
					>
						Save Name
					</button>
				</form>
			</div>

			<!-- Transfer Project -->
			<div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
				<div class="flex items-center gap-2">
					<ArrowRightLeft class="h-4 w-4 text-slate-500" />
					<h2 class="text-base font-bold text-slate-900">Transfer Workspace</h2>
				</div>
				<p class="mt-1 text-xs text-slate-500">
					Move this project to another organization where you are an owner or admin.
				</p>
				{#if transferableOrgs.length > 0 && canAdmin}
					<form method="POST" action="?/transferProject" class="mt-4 space-y-4" use:enhance>
						<select
							name="targetOrganizationId"
							bind:value={targetOrgId}
							class="block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
						>
							{#each transferableOrgs as orgItem (orgItem.organization.id)}
								<option value={orgItem.organization.id}>{orgItem.organization.name}</option>
							{/each}
						</select>
						<button
							type="submit"
							class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
						>
							Transfer Project
						</button>
					</form>
				{:else}
					<p class="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
						You have no other workspaces with admin permissions to transfer this project to.
					</p>
				{/if}
			</div>

			<!-- Danger Zone -->
			{#if canAdmin}
				<div class="rounded-2xl border border-rose-200 bg-rose-50/40 p-6 lg:col-span-2">
					<div class="flex items-center gap-2 text-rose-800">
						<AlertTriangle class="h-4 w-4" />
						<h2 class="text-base font-bold">Danger Zone</h2>
					</div>
					<p class="mt-1 text-xs text-rose-700">
						Deleting this project permanently removes all hosted builds, access keys, and recorded
						telemetry sessions. Type <strong>{data.project.name}</strong> to confirm.
					</p>
					<form
						method="POST"
						action="?/deleteProject"
						class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center"
						use:enhance
					>
						<input
							type="text"
							bind:value={deleteConfirmText}
							placeholder={data.project.name}
							class="w-full max-w-xs rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs text-slate-900"
						/>
						<button
							type="submit"
							disabled={deleteConfirmText.trim() !== data.project.name}
							class="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
						>
							<Trash2 class="h-3.5 w-3.5" /> Permanently Delete Project
						</button>
					</form>
				</div>
			{/if}
		</div>
	{/if}
</div>

<ConsoleInspectorModal
	isOpen={showInspectorModal}
	sessionId={inspectedSessionId}
	projectId={data.project.id}
	onClose={() => (showInspectorModal = false)}
/>
