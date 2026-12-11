<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import {
		ArrowLeft,
		Pin,
		GitCompare,
		Activity,
		Key,
		Settings,
		Copy,
		Check,
		Play,
		Lock,
		Globe,
		Trash2,
		Download,
		Terminal,
		Rocket,
		Plus,
		Upload,
		AlertTriangle,
		Power,
		CheckCircle2,
		XCircle,
		Maximize2,
		X,
		ClipboardCopy
	} from '@lucide/svelte';
	import { UploadManager } from '#lib/client/uploader.js';
	import ConsoleInspectorModal from '#lib/components/dashboard/ConsoleInspectorModal.svelte';
	import SdkIntegrationTabs from '#lib/components/dashboard/SdkIntegrationTabs.svelte';
	import Footer from '#lib/components/Footer.svelte';

	let { data, form } = $props();

	type TabId = 'pins' | 'builds' | 'sessions' | 'access' | 'settings';
	type PinRow = (typeof data.pins)[number];

	const activeBuild = $derived((data.builds || []).find((b) => b.isActive) || null);
	const isDemo = $derived(data.project.id === 'demo' || data.project.id.startsWith('demo_'));
	const canLaunch = $derived(Boolean(activeBuild) || isDemo);
	const activeKeys = $derived((data.accessKeys || []).filter((k) => k.isActive));

	const activeTab = $derived.by<TabId>(() => {
		const tab = page.url.searchParams.get('tab');
		if (
			tab === 'pins' ||
			tab === 'builds' ||
			tab === 'sessions' ||
			tab === 'access' ||
			tab === 'settings'
		) {
			return tab;
		}
		return (data.builds || []).length === 0 && !isDemo ? 'builds' : 'pins';
	});

	let selectedShareKey = $state('');
	let copiedPlayLink = $state(false);
	let copiedKeyId = $state<string | null>(null);
	let copiedUrlKeyId = $state<string | null>(null);
	let copiedPinId = $state<string | null>(null);

	// Pin filtering & Lightbox
	let filterPinBuildId = $state<string>('all');
	let filterPinCategory = $state<'all' | 'bug' | 'confusing' | 'fun' | 'idea'>('all');
	let lightboxPin = $state<PinRow | null>(null);

	// Session filtering & Console inspector
	let sessionSearch = $state('');
	let showInspectorModal = $state(false);
	let inspectedSessionId = $state('');

	// Build upload state
	let uploadVersion = $state('v1.0.0');
	let isDragging = $state(false);
	let isUploading = $state(false);
	let uploadProgress = $state(0);
	let uploadStatus = $state('');
	let uploadError = $state<string | null>(null);
	let uploadSuccess = $state<string | null>(null);
	let fileInputEl = $state<HTMLInputElement | null>(null);

	// Form loading & settings
	let busyAction = $state<string | null>(null);
	let renameValue = $state('');
	let deleteConfirmText = $state('');

	$effect(() => {
		if (!selectedShareKey || !activeKeys.some((k) => k.code === selectedShareKey)) {
			selectedShareKey = data.defaultKey || activeKeys[0]?.code || '';
		}
	});

	$effect(() => {
		renameValue = data.project.name;
	});

	$effect(() => {
		const count = (data.builds || []).length;
		uploadVersion = `v1.0.${count}`;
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
		const href = `${base}?tab=${tab}`;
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

	function formatLogPreview(log: { event: string; data?: unknown }): string {
		const d = log.data;
		if (d && typeof d === 'object' && 'message' in d && typeof (d as { message?: unknown }).message === 'string') {
			return (d as { message: string }).message;
		}
		if (d && typeof d === 'object' && 'reason' in d && typeof (d as { reason?: unknown }).reason === 'string') {
			return (d as { reason: string }).reason;
		}
		if (typeof d === 'string') return d;
		try {
			const serialized = JSON.stringify(d ?? {});
			return serialized === '{}' ? '' : serialized;
		} catch {
			return '';
		}
	}

	function handleCopyPinIssue(pin: PinRow) {
		const header = `[${pin.category.toUpperCase()}] ${data.project.name} (${pin.buildVersion || 'unversioned'})`;
		const meta = `Timestamp: ${formatElapsed(pin.elapsedSec)}${pin.fps ? ` | FPS: ${pin.fps}` : ''}${pin.browserInfo ? ` | Env: ${parseBrowserSummary(pin.browserInfo)}` : ''}`;
		const noteBlock = pin.note ? `\nNote:\n${pin.note}` : '';
		const logs =
			pin.recentLogs && pin.recentLogs.length > 0
				? `\n\nConsole logs:\n${pin.recentLogs.map((l) => `- ${l.event}: ${formatLogPreview(l)}`).join('\n')}`
				: '';
		const markdown = `${header}\n${meta}${noteBlock}${logs}`;
		copyText(markdown, () => {
			copiedPinId = pin.id;
			setTimeout(() => (copiedPinId = null), 2000);
		});
	}

	function parseBrowserSummary(ua: string | null | undefined): string {
		if (!ua) return 'Unknown browser';
		let browser = 'Browser';
		if (ua.includes('Edg/')) browser = 'Edge';
		else if (ua.includes('Chrome/') && !ua.includes('Chromium')) browser = 'Chrome';
		else if (ua.includes('Firefox/')) browser = 'Firefox';
		else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

		let os = 'Desktop';
		if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
		else if (ua.includes('Android')) os = 'Android';
		else if (ua.includes('Mac OS X') || ua.includes('Macintosh')) os = 'macOS';
		else if (ua.includes('Windows')) os = 'Windows';
		else if (ua.includes('Linux')) os = 'Linux';

		return `${browser} · ${os}`;
	}

	async function startZipUpload(file: File | undefined) {
		if (!file) return;
		if (!file.name.toLowerCase().endsWith('.zip')) {
			uploadError = 'Select a .zip archive containing your WebGL/HTML5 export with index.html.';
			return;
		}

		isUploading = true;
		uploadProgress = 0;
		uploadStatus = 'Preparing upload...';
		uploadError = null;
		uploadSuccess = null;

		const manager = new UploadManager({
			projectId: data.project.id,
			versionString: uploadVersion.trim() || '1.0.0',
			onProgress: (progress, count, total, currentFile) => {
				uploadProgress = progress;
				uploadStatus = currentFile
					? `Uploading ${currentFile} (${count}/${total})`
					: 'Uploading...';
			},
			onSuccess: async (total) => {
				isUploading = false;
				uploadProgress = 100;
				uploadStatus = 'Build live!';
				uploadSuccess = `Uploaded "${file.name}" (${total} files) as ${uploadVersion.trim() || '1.0.0'}.`;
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
		void startZipUpload(e.dataTransfer?.files?.[0]);
	}

	function formatElapsed(sec: number | null | undefined): string {
		const total = Math.max(0, Math.round(sec || 0));
		const m = Math.floor(total / 60);
		const s = total % 60;
		return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	}

	function formatDuration(sec: number | null | undefined): string {
		const total = Math.max(0, Math.round(sec || 0));
		const m = Math.floor(total / 60);
		const s = total % 60;
		return m > 0 ? `${m}m ${s}s` : `${s}s`;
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

	const pins = $derived(data.pins || []);
	const filteredPins = $derived(
		pins.filter((p) => {
			if (filterPinCategory !== 'all' && p.category !== filterPinCategory) return false;
			if (filterPinBuildId !== 'all') {
				if (filterPinBuildId === 'unversioned' && p.gameBuildId !== null) return false;
				if (filterPinBuildId !== 'unversioned' && p.gameBuildId !== filterPinBuildId) return false;
			}
			return true;
		})
	);

	// Build-vs-Build comparison rows with deltas relative to previous build (summaries are newest-first)
	const buildRows = $derived.by(() => {
		const summaries = data.buildSummaries || [];
		return summaries.map((bs, idx) => {
			const prev = summaries[idx + 1];
			const funDelta =
				prev && bs.funPercent !== null && prev.funPercent !== null
					? bs.funPercent - prev.funPercent
					: null;
			const durationDeltaSec =
				prev && bs.sessionCount > 0 && prev.sessionCount > 0
					? bs.avgDurationSec - prev.avgDurationSec
					: null;
			const crashDelta =
				prev && bs.sessionCount > 0 && prev.sessionCount > 0
					? bs.crashCount - prev.crashCount
					: null;
			return {
				...bs,
				prevVersion: prev?.versionString || null,
				funDelta,
				durationDeltaSec,
				crashDelta
			};
		});
	});

	const sessions = $derived(data.sessions || []);
	const filteredSessions = $derived(
		sessions.filter((s) => {
			if (!sessionSearch.trim()) return true;
			const q = sessionSearch.toLowerCase();
			return `${s.browserInfo || ''} ${s.gpuRenderer || ''} ${s.userComment || ''} ${s.buildVersion || ''}`
				.toLowerCase()
				.includes(q);
		})
	);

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
	const funRate = $derived.by(() => {
		const rated = sessions.filter((s) => Boolean(s.sentiment));
		if (rated.length === 0) return '—';
		const positive = rated.filter((s) => s.sentiment === 'fun').length;
		return `${Math.round((positive / rated.length) * 100)}%`;
	});

	// Native SVG sparkline bars for last 24 sessions
	const sparklineBars = $derived.by(() => {
		const slice = sessions.slice(0, 24).reverse();
		const maxDur = Math.max(30, ...slice.map((s) => s.duration || 0));
		return slice.map((s, idx) => ({
			id: s.id,
			x: idx * 14,
			height: Math.max(8, Math.round(((s.duration || 5) / maxDur) * 56)),
			color: s.hasCrashed
				? '#ef4444'
				: s.sentiment === 'fun'
					? '#34d399'
					: s.sentiment === 'neutral'
						? '#a1a1aa'
						: s.sentiment === 'unfun'
							? '#fb7185'
							: '#3f3f46',
			label: `${formatDuration(s.duration)} · ${s.sentiment || 'unrated'}${s.hasCrashed ? ' · CRASH' : ''}`
		}));
	});
</script>

<svelte:head>
	<title>{data.project.name} — IsItFun</title>
</svelte:head>

<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape' && lightboxPin) {
			lightboxPin = null;
		}
	}}
/>

<div class="mx-auto w-full max-w-7xl flex-1 px-6 py-8 lg:px-12">
	<!-- Breadcrumb & Header -->
	<div class="mb-6">
		<a
			href={resolve('/(app)/portal/dashboard')}
			class="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-zinc-500 transition-colors hover:text-zinc-200"
		>
			<ArrowLeft class="h-3.5 w-3.5" /> PROJECTS
		</a>

		<div class="mt-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
			<div>
				<div class="flex flex-wrap items-center gap-2.5">
					<h1 class="text-2xl font-extrabold tracking-tight text-zinc-100 sm:text-3xl">
						{data.project.name}
					</h1>

					{#if activeBuild}
						<span
							class="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-200"
						>
							{activeBuild.versionString}
						</span>
					{/if}

					{#if data.requireKey}
						<span
							class="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300"
						>
							<Lock class="h-3 w-3" /> KEY-GATED
						</span>
					{:else}
						<span
							class="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300"
						>
							<Globe class="h-3 w-3" /> PUBLIC
						</span>
					{/if}
				</div>
				<p class="mt-1 font-mono text-[11px] text-zinc-500">
					ID: {data.project.id}
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-2.5">
				{#if canLaunch}
					<button
						type="button"
						onclick={handleCopyMainLink}
						class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-700"
					>
						{#if copiedPlayLink}
							<Check class="h-3.5 w-3.5 text-emerald-400" /> Copied Link
						{:else}
							<Copy class="h-3.5 w-3.5 text-zinc-500" />
							{data.requireKey ? 'Copy Invite Link' : 'Copy Public Link'}
						{/if}
					</button>

					<a
						href="/play/{data.project.id}"
						target="_blank"
						rel="external noopener noreferrer"
						class="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
					>
						<Play class="h-3.5 w-3.5 fill-current" /> Launch Build
					</a>
				{:else}
					<button
						type="button"
						disabled
						title="Upload a build first"
						class="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-2 text-xs font-semibold text-zinc-600"
					>
						<Copy class="h-3.5 w-3.5" /> Copy Link
					</button>

					<button
						type="button"
						onclick={() => selectTab('builds')}
						class="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
					>
						<Upload class="h-3.5 w-3.5" /> Upload First Build
					</button>
				{/if}
			</div>
		</div>

		{#if !canLaunch}
			<div
				class="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5 sm:grid-cols-3"
			>
				<div class="flex items-center gap-2.5 text-xs">
					<span
						class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 font-mono text-[10px] font-bold text-zinc-950"
						>1</span
					>
					<span class="font-medium text-zinc-200">Upload a zipped browser build (.zip)</span>
				</div>
				<div class="flex items-center gap-2.5 text-xs text-zinc-400">
					<span
						class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-950 font-mono text-[10px] font-bold text-zinc-400"
						>2</span
					>
					<span>Launch build &amp; verify overlay pin capture</span>
				</div>
				<div class="flex items-center gap-2.5 text-xs text-zinc-400">
					<span
						class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-950 font-mono text-[10px] font-bold text-zinc-400"
						>3</span
					>
					<span>Share playtest link with testers</span>
				</div>
			</div>
		{/if}

		{#if data.requireKey && activeKeys.length === 0}
			<div
				class="mt-4 flex flex-col justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 sm:flex-row sm:items-center"
			>
				<div>
					<strong>No active keys:</strong> Key-Gated mode is on, so external testers need a key or
					you can switch to Public mode.
				</div>
				<button
					type="button"
					onclick={() => selectTab('access')}
					class="shrink-0 rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-zinc-950 hover:bg-amber-300"
				>
					Configure Access
				</button>
			</div>
		{/if}
	</div>

	{#if form?.error}
		<div
			class="mb-6 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300"
		>
			<XCircle class="h-4 w-4 shrink-0 text-rose-400" />
			<span>{form.error}</span>
		</div>
	{:else if form?.success}
		<div
			class="mb-6 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300"
		>
			<CheckCircle2 class="h-4 w-4 shrink-0 text-emerald-400" />
			<span>Saved cleanly.</span>
		</div>
	{/if}

	<!-- Tab Navigation -->
	<div class="mb-8 flex gap-1 overflow-x-auto border-b border-zinc-800">
		<button
			type="button"
			onclick={() => selectTab('pins')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 font-mono text-xs font-semibold transition-colors {activeTab === 'pins'
				? 'border-amber-400 text-amber-300'
				: 'border-transparent text-zinc-500 hover:text-zinc-200'}"
		>
			<Pin class="h-3.5 w-3.5" /> Pins ({pins.length})
		</button>
		<button
			type="button"
			onclick={() => selectTab('builds')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 font-mono text-xs font-semibold transition-colors {activeTab === 'builds'
				? 'border-amber-400 text-amber-300'
				: 'border-transparent text-zinc-500 hover:text-zinc-200'}"
		>
			<GitCompare class="h-3.5 w-3.5" /> Builds &amp; Diffs ({(data.builds || []).length})
		</button>
		<button
			type="button"
			onclick={() => selectTab('sessions')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 font-mono text-xs font-semibold transition-colors {activeTab === 'sessions'
				? 'border-amber-400 text-amber-300'
				: 'border-transparent text-zinc-500 hover:text-zinc-200'}"
		>
			<Activity class="h-3.5 w-3.5" /> Sessions ({sessions.length})
		</button>
		<button
			type="button"
			onclick={() => selectTab('access')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 font-mono text-xs font-semibold transition-colors {activeTab === 'access'
				? 'border-amber-400 text-amber-300'
				: 'border-transparent text-zinc-500 hover:text-zinc-200'}"
		>
			<Key class="h-3.5 w-3.5" /> Access ({activeKeys.length})
		</button>
		<button
			type="button"
			onclick={() => selectTab('settings')}
			class="inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 font-mono text-xs font-semibold transition-colors {activeTab === 'settings'
				? 'border-amber-400 text-amber-300'
				: 'border-transparent text-zinc-500 hover:text-zinc-200'}"
		>
			<Settings class="h-3.5 w-3.5" /> Settings &amp; SDK
		</button>
	</div>

	<!-- TAB 1: PINS -->
	{#if activeTab === 'pins'}
		<div class="space-y-6">
			<!-- Filters Ribbon -->
			<div
				class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
			>
				<div class="flex flex-wrap items-center gap-1.5 font-mono text-xs">
					<span class="mr-1 text-[11px] text-zinc-500 uppercase">Category:</span>
					{#each ['all', 'bug', 'confusing', 'fun', 'idea'] as cat (cat)}
						<button
							type="button"
							onclick={() => (filterPinCategory = cat as typeof filterPinCategory)}
							class="rounded-md px-2.5 py-1 text-[11px] font-bold uppercase transition-colors {filterPinCategory === cat
								? 'bg-amber-400 text-zinc-950'
								: 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'}"
						>
							{cat}
						</button>
					{/each}
				</div>

				{#if (data.builds || []).length > 0}
					<div class="flex items-center gap-2">
						<span class="font-mono text-[11px] text-zinc-500 uppercase">Build:</span>
						<select
							bind:value={filterPinBuildId}
							class="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-mono text-xs text-zinc-200 focus:border-amber-400 focus:ring-0"
						>
							<option value="all">All Builds</option>
							{#each data.builds || [] as b (b.id)}
								<option value={b.id}>{b.versionString}{b.isActive ? ' (Live)' : ''}</option>
							{/each}
							<option value="unversioned">Unversioned</option>
						</select>
					</div>
				{/if}
			</div>

			{#if !canLaunch && pins.length === 0}
				<div
					class="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-16 text-center"
				>
					<Upload class="mx-auto mb-3 h-7 w-7 text-amber-400/70" />
					<p class="text-base font-bold text-zinc-100">Upload your first build</p>
					<p class="mx-auto mt-1.5 max-w-md text-sm text-zinc-400">
						Once a browser build is uploaded, launch it or share the playtest link to start
						capturing timestamped screenshot pins here.
					</p>
					<button
						type="button"
						onclick={() => selectTab('builds')}
						class="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-300"
					>
						<Upload class="h-3.5 w-3.5" /> Go to Builds
					</button>
				</div>
			{:else if pins.length === 0}
				<div
					class="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-16 text-center"
				>
					<Pin class="mx-auto mb-3 h-7 w-7 text-amber-400/70" />
					<p class="text-base font-bold text-zinc-100">No pins captured yet</p>
					<p class="mx-auto mt-1.5 max-w-md text-sm text-zinc-400">
						Launch the live build or share the playtest link. Whenever you or a tester click
						<strong class="font-semibold text-zinc-200">Pin Moment</strong> in the overlay, the
						canvas frame, FPS, and recent console logs appear here.
					</p>
				</div>
			{:else if filteredPins.length === 0}
				<div
					class="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-12 text-center"
				>
					<p class="text-sm font-bold text-zinc-200">No pins match the active filters</p>
					<button
						type="button"
						onclick={() => {
							filterPinCategory = 'all';
							filterPinBuildId = 'all';
						}}
						class="mt-3 rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-amber-400"
					>
						Reset filters
					</button>
				</div>
			{:else}
				<div class="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
					{#each filteredPins as pin (pin.id)}
						<article
							class="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/80"
						>
							{#if pin.hasScreenshot}
								<button
									type="button"
									onclick={() => (lightboxPin = pin)}
									class="group relative block h-48 w-full overflow-hidden border-b border-zinc-800 bg-black"
								>
									<img
										src="/v1/projects/{data.project.id}/pins/{pin.id}/screenshot"
										alt="Playtest screenshot"
										loading="lazy"
										class="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
									/>
									<span
										class="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-950/85 px-2 py-1 font-mono text-[10px] font-semibold text-zinc-200 opacity-0 transition-opacity group-hover:opacity-100"
									>
										<Maximize2 class="h-3 w-3" /> Zoom
									</span>
								</button>
							{:else}
								<div
									class="flex h-24 items-center justify-center border-b border-zinc-800 bg-zinc-950/60 font-mono text-[11px] text-zinc-600"
								>
									NO CANVAS FRAME CAPTURED
								</div>
							{/if}

							<div class="flex flex-1 flex-col justify-between p-4">
								<div>
									<div class="flex items-center justify-between gap-2 font-mono text-[11px]">
										<div class="flex flex-wrap items-center gap-1.5">
											<span
												class="rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase {pin.category === 'bug'
													? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
													: pin.category === 'fun'
														? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
														: pin.category === 'idea'
															? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
															: 'border-amber-500/30 bg-amber-500/10 text-amber-300'}"
											>
												{pin.category}
											</span>
											<span class="text-zinc-300">{formatElapsed(pin.elapsedSec)}</span>
											{#if pin.fps}
												<span class="text-emerald-400">{pin.fps} FPS</span>
											{/if}
											{#if pin.buildVersion}
												<span
													class="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-400"
												>
													{pin.buildVersion}
												</span>
											{/if}
										</div>

										<div class="flex items-center gap-1">
											<button
												type="button"
												onclick={() => handleCopyPinIssue(pin)}
												title="Copy Markdown bug report"
												aria-label="Copy issue"
												class="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
											>
												{#if copiedPinId === pin.id}
													<Check class="h-3 w-3 text-emerald-400" />
													<span class="text-emerald-400">Copied</span>
												{:else}
													<ClipboardCopy class="h-3 w-3" />
												{/if}
											</button>

											<form
												method="POST"
												action="?/deletePin"
												use:enhance={({ cancel }) => {
													if (!confirm('Delete this playtest pin permanently?')) {
														cancel();
														return;
													}
													busyAction = `deletePin:${pin.id}`;
													return async ({ update }) => {
														busyAction = null;
														await update();
													};
												}}
											>
												<input type="hidden" name="pinId" value={pin.id} />
												<button
													type="submit"
													disabled={busyAction === `deletePin:${pin.id}`}
													aria-label="Delete pin"
													class="rounded p-1 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-40"
												>
													<Trash2 class="h-3.5 w-3.5" />
												</button>
											</form>
										</div>
									</div>

									<p class="mt-3 text-sm leading-relaxed text-zinc-200">
										{pin.note || 'No tester note provided.'}
									</p>
								</div>

								<div class="mt-4 space-y-2 border-t border-zinc-800/80 pt-3">
									<div class="flex items-center justify-between font-mono text-[10px] text-zinc-500">
										<span>{formatDate(pin.createdAt)}</span>
										<button
											type="button"
											onclick={() => {
												inspectedSessionId = pin.sessionId;
												showInspectorModal = true;
											}}
											class="text-amber-400 hover:underline"
										>
											Session Logs →
										</button>
									</div>

									{#if pin.recentLogs && pin.recentLogs.length > 0}
										<details
											class="rounded border border-zinc-800 bg-zinc-950/80 p-2 font-mono text-[10px]"
										>
											<summary class="cursor-pointer font-semibold text-rose-300">
												{pin.recentLogs.length} console err/warn captured
											</summary>
											<div class="mt-2 max-h-28 space-y-1 overflow-y-auto text-zinc-400">
												{#each pin.recentLogs as log, idx (idx)}
													{@const preview = formatLogPreview(log)}
													<div class="truncate" title={preview}>
														<span class="text-rose-400">{log.event}</span>{#if preview}: {preview}{/if}
													</div>
												{/each}
											</div>
										</details>
									{/if}
								</div>
							</div>
						</article>
					{/each}
				</div>
			{/if}
		</div>

	<!-- TAB 2: BUILDS & DIFFS -->
	{:else if activeTab === 'builds'}
		<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
			<!-- Upload Dropzone -->
			<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
				<h2 class="text-sm font-bold text-zinc-100">Deploy Build</h2>
				<p class="mt-1 text-sm text-zinc-400">
					Drop a <code class="font-mono text-xs text-amber-300">.zip</code> bundle containing
					<code class="font-mono text-xs text-zinc-300">index.html</code>.
				</p>

				<div class="mt-4">
					<label
						for="build-version"
						class="block font-mono text-[11px] font-semibold text-zinc-400 uppercase"
					>
						Version Tag
					</label>
					<input
						id="build-version"
						type="text"
						bind:value={uploadVersion}
						placeholder="v1.0.1"
						class="mt-1.5 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 focus:border-amber-400 focus:ring-0"
					/>
				</div>

				<div
					role="region"
					aria-label="ZIP Upload Dropzone"
					ondragover={(e) => {
						e.preventDefault();
						isDragging = true;
					}}
					ondragleave={() => (isDragging = false)}
					ondrop={handleDrop}
					class="mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors {isDragging
						? 'border-amber-400 bg-amber-500/10'
						: 'border-zinc-700 bg-zinc-950/60 hover:border-zinc-600'}"
				>
					<Upload class="h-7 w-7 text-amber-400" />
					<p class="mt-3 text-xs font-bold text-zinc-200">Drop WebGL .zip here</p>
					<p class="mt-1 font-mono text-[11px] text-zinc-500">Beta max: 250 MB</p>

					<input
						bind:this={fileInputEl}
						type="file"
						accept=".zip"
						class="hidden"
						onchange={(e) => void startZipUpload(e.currentTarget.files?.[0])}
					/>
					<button
						type="button"
						disabled={isUploading}
						onclick={() => fileInputEl?.click()}
						class="mt-4 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-300 disabled:opacity-50"
					>
						{isUploading ? 'Uploading...' : 'Select .zip'}
					</button>
				</div>

				{#if isUploading}
					<div class="mt-4 space-y-1.5">
						<div class="flex justify-between font-mono text-[11px] text-zinc-400">
							<span class="truncate">{uploadStatus}</span>
							<span>{uploadProgress}%</span>
						</div>
						<div class="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
							<div class="h-full bg-amber-400 transition-all" style="width: {uploadProgress}%"></div>
						</div>
					</div>
				{/if}

				{#if uploadError}
					<p
						class="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
					>
						{uploadError}
					</p>
				{/if}
				{#if uploadSuccess}
					<p
						class="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300"
					>
						{uploadSuccess}
					</p>
				{/if}
			</div>

			<!-- Build-vs-Build Diff Table -->
			<div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70 lg:col-span-2">
				<div class="border-b border-zinc-800 px-6 py-4">
					<h2 class="text-sm font-bold text-zinc-100">Build-vs-Build Comparison</h2>
					<p class="mt-0.5 text-sm text-zinc-400">
						Compare playtime, % Fun, pins, and crashes against the preceding build.
					</p>
				</div>

				{#if buildRows.length === 0}
					<div class="py-16 text-center text-sm text-zinc-500">
						No builds uploaded yet. Drop a <code class="font-mono text-xs text-zinc-300">.zip</code> on the left to deploy your first version.
					</div>
				{:else}
					<div class="overflow-x-auto">
						<table class="w-full text-left text-xs">
							<thead>
								<tr
									class="border-b border-zinc-800 bg-zinc-950/60 font-mono text-[10px] text-zinc-500 uppercase"
								>
									<th class="px-4 py-3">Build</th>
									<th class="px-4 py-3">Runs</th>
									<th class="px-4 py-3">Avg Time</th>
									<th class="px-4 py-3">% Fun</th>
									<th class="px-4 py-3">Pins</th>
									<th class="px-4 py-3">Crashes</th>
									<th class="px-4 py-3 text-right">Action</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-zinc-800/80">
								{#each buildRows as bs (bs.buildId)}
									<tr class="hover:bg-zinc-950/40">
										<td class="px-4 py-3.5">
											<div class="flex items-center gap-2">
												<span class="font-mono font-bold text-zinc-100">{bs.versionString}</span>
												{#if bs.isActive}
													<span
														class="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 uppercase"
													>
														LIVE
													</span>
												{/if}
											</div>
											<div class="mt-0.5 font-mono text-[10px] text-zinc-500">
												{formatBytes(bs.totalSizeBytes)} · {formatDate(bs.uploadedAt)}
											</div>
										</td>
										<td class="px-4 py-3.5 font-mono text-zinc-200">{bs.sessionCount}</td>
										<td class="px-4 py-3.5 font-mono text-zinc-300">
											<span>{formatDuration(bs.avgDurationSec)}</span>
											{#if bs.durationDeltaSec !== null && bs.durationDeltaSec !== 0}
												<span
													title="vs {bs.prevVersion}"
													class="ml-1.5 rounded px-1 py-0.5 text-[10px] font-semibold {bs.durationDeltaSec > 0
														? 'bg-emerald-500/10 text-emerald-300'
														: 'bg-rose-500/10 text-rose-300'}"
												>
													{bs.durationDeltaSec > 0 ? '+' : ''}{bs.durationDeltaSec}s
												</span>
											{/if}
										</td>
										<td class="px-4 py-3.5 font-mono font-bold text-emerald-400">
											<span>{bs.funPercent !== null ? `${bs.funPercent}%` : '—'}</span>
											{#if bs.funDelta !== null && bs.funDelta !== 0}
												<span
													title="vs {bs.prevVersion}"
													class="ml-1.5 rounded px-1 py-0.5 text-[10px] font-semibold {bs.funDelta > 0
														? 'bg-emerald-500/10 text-emerald-300'
														: 'bg-rose-500/10 text-rose-300'}"
												>
													{bs.funDelta > 0 ? '+' : ''}{bs.funDelta}%
												</span>
											{/if}
										</td>
										<td class="px-4 py-3.5 font-mono text-amber-400">{bs.pinCount}</td>
										<td
											class="px-4 py-3.5 font-mono {bs.crashCount > 0
												? 'font-bold text-rose-400'
												: 'text-zinc-500'}"
										>
											<span>{bs.crashCount}</span>
											{#if bs.crashDelta !== null && bs.crashDelta !== 0}
												<span
													title="vs {bs.prevVersion}"
													class="ml-1.5 rounded px-1 py-0.5 text-[10px] font-semibold {bs.crashDelta < 0
														? 'bg-emerald-500/10 text-emerald-300'
														: 'bg-rose-500/10 text-rose-300'}"
												>
													{bs.crashDelta > 0 ? '+' : ''}{bs.crashDelta}
												</span>
											{/if}
										</td>
										<td class="px-4 py-3.5 text-right">
											{#if !bs.isActive}
												<form
													method="POST"
													action="?/rollbackBuild"
													use:enhance={() => {
														busyAction = `rollback:${bs.buildId}`;
														return async ({ update }) => {
															busyAction = null;
															await update();
														};
													}}
												>
													<input type="hidden" name="buildId" value={bs.buildId} />
													<input
														type="hidden"
														name="totalSizeBytes"
														value={bs.totalSizeBytes || 0}
													/>
													<button
														type="submit"
														disabled={busyAction === `rollback:${bs.buildId}`}
														class="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:border-amber-400 hover:text-amber-300 disabled:opacity-40"
													>
														<Rocket class="h-3 w-3" /> Set Live
													</button>
												</form>
											{:else}
												<span class="font-mono text-[10px] text-zinc-500">Active</span>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		</div>

	<!-- TAB 3: SESSIONS -->
	{:else if activeTab === 'sessions'}
		<div class="space-y-6">
			<div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
					<p class="font-mono text-[10px] text-zinc-500 uppercase">Recorded Runs</p>
					<p class="mt-1.5 font-mono text-2xl font-extrabold text-zinc-100">{sessions.length}</p>
				</div>
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
					<p class="font-mono text-[10px] text-zinc-500 uppercase">Crash-Free</p>
					<p class="mt-1.5 font-mono text-2xl font-extrabold text-emerald-400">{crashFreeRate}</p>
				</div>
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
					<p class="font-mono text-[10px] text-zinc-500 uppercase">Avg FPS</p>
					<p class="mt-1.5 font-mono text-2xl font-extrabold text-zinc-100">{avgFps}</p>
				</div>
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
					<p class="font-mono text-[10px] text-zinc-500 uppercase">Fun Verdict</p>
					<p class="mt-1.5 font-mono text-2xl font-extrabold text-amber-400">{funRate}</p>
				</div>
			</div>

			<!-- Lightweight Native SVG Sparkline + JSON Export -->
			<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
				<div class="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
					<div>
						<h2 class="text-sm font-bold text-zinc-100">Recent Session Durations &amp; Verdicts</h2>
						<p class="font-mono text-[11px] text-zinc-500">
							Emerald = Fun · Slate = Okay · Rose = Not Fun · Red = Crashed · Dim = Unrated
						</p>
					</div>
					<a
						href="/v1/projects/{data.project.id}/export/json"
						rel="external"
						download
						class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-xs font-semibold text-zinc-200 hover:border-amber-400"
					>
						<Download class="h-3.5 w-3.5" /> Export JSON
					</a>
				</div>

				{#if sparklineBars.length === 0}
					<div class="py-6 text-center font-mono text-xs text-zinc-600">
						No session telemetry yet.
					</div>
				{:else}
					<svg viewBox="0 0 {Math.max(336, sparklineBars.length * 14)} 64" class="h-20 w-full">
						{#each sparklineBars as bar (bar.id)}
							<rect x={bar.x} y={60 - bar.height} width="10" height={bar.height} rx="2" fill={bar.color}>
								<title>{bar.label}</title>
							</rect>
						{/each}
					</svg>
				{/if}
			</div>

			<!-- Session List -->
			<div class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70">
				<div
					class="flex flex-col justify-between gap-3 border-b border-zinc-800 px-5 py-4 sm:flex-row sm:items-center"
				>
					<h2 class="text-sm font-bold text-zinc-100">Playtest Sessions</h2>
					<input
						type="text"
						bind:value={sessionSearch}
						placeholder="Filter browser, GPU, build, comment..."
						class="w-full max-w-xs rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-600 focus:border-amber-400 focus:ring-0"
					/>
				</div>

				{#if filteredSessions.length === 0}
					<div class="py-12 text-center text-sm text-zinc-500">No matching sessions.</div>
				{:else}
					<div class="divide-y divide-zinc-800/80">
						{#each filteredSessions as s (s.id)}
							<div
								class="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
							>
								<div class="min-w-0">
									<div class="flex flex-wrap items-center gap-2 font-mono text-xs">
										<span class="font-bold text-zinc-200">{formatDuration(s.duration)}</span>
										{#if s.buildVersion}
											<span
												class="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-400"
											>
												{s.buildVersion}
											</span>
										{/if}
										{#if s.hasCrashed}
											<span
												class="rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-bold text-rose-300"
											>
												CRASHED
											</span>
										{:else}
											<span
												class="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300"
											>
												STABLE
											</span>
										{/if}
										{#if s.sentiment}
											<span
												class="rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase {s.sentiment === 'fun'
													? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
													: s.sentiment === 'unfun'
														? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
														: 'border-zinc-700 bg-zinc-950 text-zinc-300'}"
											>
												{s.sentiment === 'neutral'
													? 'Okay'
													: s.sentiment === 'unfun'
														? 'Not Fun'
														: 'Fun'}
											</span>
										{/if}
										{#if s.avgFps}
											<span class="text-zinc-400">{Math.round(s.avgFps)} FPS</span>
										{/if}
										<span class="text-zinc-500"
											>{s.logCount} logs · {formatDate(s.createdAt)}</span
										>
									</div>
									{#if s.userComment}
										<p class="mt-1 text-sm text-zinc-300 italic">“{s.userComment}”</p>
									{/if}
									<p
										class="mt-0.5 truncate font-mono text-[11px] text-zinc-500"
										title={s.browserInfo || ''}
									>
										{parseBrowserSummary(s.browserInfo)}{s.gpuRenderer ? ` · ${s.gpuRenderer}` : ''}
									</p>
								</div>

								<div class="flex shrink-0 items-center gap-2">
									<button
										type="button"
										onclick={() => {
											inspectedSessionId = s.id;
											showInspectorModal = true;
										}}
										class="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:border-amber-400"
									>
										<Terminal class="h-3.5 w-3.5 text-amber-400" /> Logs
									</button>
									<form
										method="POST"
										action="?/deleteSession"
										use:enhance={({ cancel }) => {
											if (!confirm('Delete this playtest session and its recorded telemetry?')) {
												cancel();
											}
										}}
									>
										<input type="hidden" name="sessionId" value={s.id} />
										<button
											type="submit"
											aria-label="Delete session"
											class="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-500 hover:border-rose-500/30 hover:text-rose-400"
										>
											<Trash2 class="h-3.5 w-3.5" />
										</button>
									</form>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</div>

	<!-- TAB 4: ACCESS -->
	{:else if activeTab === 'access'}
		<div class="space-y-6">
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
					<div class="flex items-start justify-between gap-4">
						<div>
							<h2 class="text-sm font-bold text-zinc-100">Access Mode</h2>
							<p class="mt-1 text-sm text-zinc-400">
								Toggle between key-protected private playtests and open public URLs. When signed in as
								the project owner, you bypass keys automatically.
							</p>
						</div>
						<span
							class="inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold {data.requireKey
								? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
								: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}"
						>
							{data.requireKey ? 'KEY-GATED' : 'PUBLIC'}
						</span>
					</div>

					<form method="POST" action="?/toggleAccessMode" class="mt-5" use:enhance>
						<input type="hidden" name="requireKey" value={data.requireKey ? 'false' : 'true'} />
						<button
							type="submit"
							class="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold transition-colors {data.requireKey
								? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
								: 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'}"
						>
							{#if data.requireKey}
								<Globe class="h-3.5 w-3.5" /> Switch to Public Playtest
							{:else}
								<Lock class="h-3.5 w-3.5" /> Enable Key-Gated Playtest
							{/if}
						</button>
					</form>
				</div>

				<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
					<h2 class="text-sm font-bold text-zinc-100">Share Playtest Link</h2>
					<p class="mt-1 text-sm text-zinc-400">
						{data.requireKey
							? 'Includes ?key= so invited testers launch straight into the build.'
							: 'Public mode active — anyone with this link can play immediately.'}
					</p>

					{#if data.requireKey && activeKeys.length > 0}
						<label class="mt-4 block font-mono text-[11px] text-zinc-400">
							Invite Key
							<select
								bind:value={selectedShareKey}
								class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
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
							class="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-300"
						/>
						<button
							type="button"
							onclick={handleCopyMainLink}
							class="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-300"
						>
							{#if copiedPlayLink}
								<Check class="h-3.5 w-3.5" /> Copied
							{:else}
								<Copy class="h-3.5 w-3.5" /> Copy
							{/if}
						</button>
					</div>
				</div>
			</div>

			<!-- Keys Table -->
			<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
				<h2 class="text-sm font-bold text-zinc-100">Access Keys</h2>
				<form
					method="POST"
					action="?/createKey"
					class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4 sm:items-end"
					use:enhance={() => {
						return async ({ update, formElement }) => {
							await update();
							formElement.reset();
						};
					}}
				>
					<div>
						<label for="key-name" class="block font-mono text-[11px] text-zinc-400 uppercase"
							>Label</label
						>
						<input
							id="key-name"
							name="name"
							type="text"
							required
							placeholder="Discord Wave 1"
							class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
						/>
					</div>
					<div>
						<label for="key-max-uses" class="block font-mono text-[11px] text-zinc-400 uppercase"
							>Max Uses</label
						>
						<input
							id="key-max-uses"
							name="maxUses"
							type="number"
							min="1"
							placeholder="Unlimited"
							class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
						/>
					</div>
					<div>
						<label for="key-expires" class="block font-mono text-[11px] text-zinc-400 uppercase"
							>Expires At</label
						>
						<input
							id="key-expires"
							name="expiresAt"
							type="datetime-local"
							class="mt-1 block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
						/>
					</div>
					<button
						type="submit"
						class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-300"
					>
						<Plus class="h-3.5 w-3.5" /> Generate Key
					</button>
				</form>

				<div class="mt-6 overflow-x-auto">
					<table class="w-full text-left text-xs">
						<thead>
							<tr class="border-b border-zinc-800 font-mono text-[10px] text-zinc-500 uppercase">
								<th class="pb-3">Name</th>
								<th class="pb-3">Code</th>
								<th class="pb-3">Uses</th>
								<th class="pb-3">Expires</th>
								<th class="pb-3">Status</th>
								<th class="pb-3 text-right">Actions</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-zinc-800/80">
							{#each data.accessKeys || [] as ak (ak.id)}
								<tr>
									<td class="py-3 font-semibold text-zinc-200">{ak.name}</td>
									<td class="py-3">
										<div class="flex items-center gap-2">
											<code
												class="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-amber-300"
												>{ak.code}</code
											>
											<button
												type="button"
												onclick={() => handleCopyKeyCode(ak.id, ak.code)}
												class="text-zinc-500 hover:text-zinc-200"
												title="Copy code"
											>
												{#if copiedKeyId === ak.id}
													<Check class="h-3.5 w-3.5 text-emerald-400" />
												{:else}
													<Copy class="h-3.5 w-3.5" />
												{/if}
											</button>
											<button
												type="button"
												onclick={() => handleCopyKeyUrl(ak.id, ak.code)}
												class="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] text-zinc-300 hover:border-amber-400"
											>
												{copiedUrlKeyId === ak.id ? 'Copied' : '?key URL'}
											</button>
										</div>
									</td>
									<td class="py-3 font-mono text-zinc-400">
										{ak.usedCount ?? 0} / {ak.maxUses ?? '∞'}
									</td>
									<td class="py-3 font-mono text-zinc-500">{formatDate(ak.expiresAt)}</td>
									<td class="py-3">
										<span
											class="rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase {ak.isActive
												? 'bg-emerald-500/10 text-emerald-300'
												: 'bg-zinc-800 text-zinc-500'}"
										>
											{ak.isActive ? 'Active' : 'Paused'}
										</span>
									</td>
									<td class="py-3">
										<div class="flex items-center justify-end gap-2">
											<form method="POST" action="?/toggleKey" use:enhance>
												<input type="hidden" name="keyId" value={ak.id} />
												<input type="hidden" name="isActive" value={ak.isActive ? 'false' : 'true'} />
												<button
													type="submit"
													class="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-300 hover:border-zinc-600"
												>
													<Power class="h-3 w-3" /> {ak.isActive ? 'Pause' : 'Enable'}
												</button>
											</form>
											<form
												method="POST"
												action="?/deleteKey"
												use:enhance={({ cancel }) => {
													if (!confirm(`Delete access key "${ak.name}" (${ak.code})?`)) {
														cancel();
													}
												}}
											>
												<input type="hidden" name="keyId" value={ak.id} />
												<button
													type="submit"
													aria-label="Delete key"
													class="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-500 hover:border-rose-500/30 hover:text-rose-400"
												>
													<Trash2 class="h-3.5 w-3.5" />
												</button>
											</form>
										</div>
									</td>
								</tr>
							{:else}
								<tr>
									<td colspan="6" class="py-8 text-center text-sm text-zinc-500">
										No access keys generated yet.
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</div>

	<!-- TAB 5: SETTINGS & OPTIONAL SDK -->
	{:else if activeTab === 'settings'}
		<div class="space-y-6">
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
					<h2 class="text-sm font-bold text-zinc-100">Project Name</h2>
					<p class="mt-1 text-sm text-zinc-400">Rename your playtest project.</p>
					<form method="POST" action="?/updateProject" class="mt-4 space-y-4" use:enhance>
						<input
							name="name"
							type="text"
							required
							bind:value={renameValue}
							class="block w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-400 focus:ring-0"
						/>
						<button
							type="submit"
							class="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-300"
						>
							Save Name
						</button>
					</form>
				</div>

				<div class="rounded-xl border border-rose-500/30 bg-rose-950/20 p-6">
					<div class="flex items-center gap-2 text-rose-300">
						<AlertTriangle class="h-4 w-4" />
						<h2 class="text-sm font-bold">Danger Zone</h2>
					</div>
					<p class="mt-1 text-sm text-rose-200/80">
						Permanently deletes all builds, R2 assets, screenshot pins, and sessions. Type
						<strong class="font-mono text-white">{data.project.name}</strong> to confirm.
					</p>
					<form
						method="POST"
						action="?/deleteProject"
						class="mt-4 flex flex-col gap-3 sm:flex-row"
						use:enhance
					>
						<input
							type="text"
							bind:value={deleteConfirmText}
							placeholder={data.project.name}
							class="flex-1 rounded-lg border border-rose-500/30 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"
						/>
						<button
							type="submit"
							disabled={deleteConfirmText.trim() !== data.project.name}
							class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
						>
							<Trash2 class="h-3.5 w-3.5" /> Delete Project
						</button>
					</form>
				</div>
			</div>

			<details class="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
				<summary
					class="cursor-pointer font-mono text-xs font-bold text-zinc-300 uppercase hover:text-amber-300"
				>
					Optional: Custom Engine Event SDK (window.IsItFun.log)
				</summary>
				<div class="mt-4">
					<SdkIntegrationTabs origin={data.origin} projectId={data.project.id} />
				</div>
			</details>
		</div>
	{/if}
</div>

<Footer />

<!-- Screenshot Lightbox Modal -->
{#if lightboxPin}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4 backdrop-blur-sm"
		role="dialog"
		aria-modal="true"
		tabindex="-1"
		onclick={(e) => {
			if (e.target === e.currentTarget) lightboxPin = null;
		}}
	>
		<div
			class="w-full max-w-5xl overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl"
		>
			<div
				class="flex items-center justify-between border-b border-zinc-800 bg-zinc-950 px-5 py-3 font-mono text-xs"
			>
				<div class="flex items-center gap-3">
					<span class="font-bold text-amber-400 uppercase">{lightboxPin.category}</span>
					<span class="text-zinc-300">{formatElapsed(lightboxPin.elapsedSec)}</span>
					{#if lightboxPin.fps}
						<span class="text-emerald-400">{lightboxPin.fps} FPS</span>
					{/if}
					{#if lightboxPin.buildVersion}
						<span class="text-zinc-400">{lightboxPin.buildVersion}</span>
					{/if}
				</div>
				<button
					type="button"
					onclick={() => (lightboxPin = null)}
					class="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
					aria-label="Close image preview"
				>
					<X class="h-4 w-4" />
				</button>
			</div>
			<div class="flex max-h-[75vh] items-center justify-center bg-black p-2">
				<img
					src="/v1/projects/{data.project.id}/pins/{lightboxPin.id}/screenshot"
					alt="Pin screenshot zoom"
					class="max-h-[72vh] max-w-full object-contain"
				/>
			</div>
			{#if lightboxPin.note}
				<div class="border-t border-zinc-800 bg-zinc-950 px-5 py-3 text-sm text-zinc-200">
					{lightboxPin.note}
				</div>
			{/if}
		</div>
	</div>
{/if}

<ConsoleInspectorModal
	isOpen={showInspectorModal}
	sessionId={inspectedSessionId}
	projectId={data.project.id}
	onClose={() => (showInspectorModal = false)}
/>
