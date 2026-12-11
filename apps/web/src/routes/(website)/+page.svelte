<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Footer from '#lib/components/Footer.svelte';
	import { ArrowRight, Pin, Layers, GitCompare, Terminal, Sparkles } from '@lucide/svelte';

	interface DemoPin {
		id: string;
		category: 'bug' | 'confusing' | 'fun' | 'idea';
		elapsedSec: number;
		fps: number;
		note: string;
		buildVersion: string;
		recentLogsCount: number;
		previewUrl: string | null;
	}

	interface DemoVerdict {
		sentiment: 'fun' | 'neutral' | 'unfun';
		comment: string;
	}

	let liveFps = $state(60);
	let liveElapsed = $state(0);
	let liveErrors = $state(0);
	let demoPins = $state<DemoPin[]>([]);
	let latestVerdict = $state<DemoVerdict | null>(null);

	function formatElapsed(sec: number): string {
		const m = Math.floor(sec / 60);
		const s = sec % 60;
		return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	}

	onMount(() => {
		function handleMessage(e: MessageEvent) {
			if (!e.data || typeof e.data !== 'object') return;
			if (e.data.type === 'isitfun:telemetry') {
				if (typeof e.data.fps === 'number') liveFps = e.data.fps;
				if (typeof e.data.elapsedSec === 'number') liveElapsed = e.data.elapsedSec;
				if (typeof e.data.errorCount === 'number') liveErrors = e.data.errorCount;
			} else if (e.data.type === 'isitfun:pin' && e.data.pin) {
				demoPins = [
					{
						id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
						category: e.data.pin.category || 'bug',
						elapsedSec: Number(e.data.pin.elapsedSec || 0),
						fps: Number(e.data.pin.fps || liveFps),
						note: String(e.data.pin.note || ''),
						buildVersion: String(e.data.pin.buildVersion || 'v1.0.0'),
						recentLogsCount: Number(e.data.pin.recentLogsCount || 0),
						previewUrl: e.data.pin.previewUrl || null
					},
					...demoPins
				].slice(0, 6);
			} else if (e.data.type === 'isitfun:verdict' && e.data.verdict) {
				latestVerdict = {
					sentiment: e.data.verdict.sentiment,
					comment: String(e.data.verdict.comment || '')
				};
			}
		}

		window.addEventListener('message', handleMessage);
		return () => window.removeEventListener('message', handleMessage);
	});
</script>

<svelte:head>
	<title>IsItFun — Zero-SDK WebGL Playtest Lab</title>
	<meta
		name="description"
		content="Drop a WebGL build, send a link, and get timestamped canvas screenshot pins, FPS snapshots, and build-vs-build Fun diffs with zero SDK code."
	/>
</svelte:head>

<div class="flex min-h-screen flex-col text-zinc-100">
	<!-- Top Navigation -->
	<header class="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
		<div class="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5 lg:px-12">
			<div class="flex items-center gap-3">
				<div
					class="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 font-mono text-[11px] font-black text-amber-400"
				>
					LAB
				</div>
				<span class="text-sm font-bold tracking-tight text-zinc-100">IsItFun</span>
				<span
					class="hidden rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300 uppercase sm:inline-block"
				>
					Free Public Beta
				</span>
			</div>

			<div class="flex items-center gap-4">
				<a
					href="#sandbox"
					class="hidden text-xs font-semibold text-zinc-400 transition-colors hover:text-zinc-100 sm:inline-block"
				>
					Live Demo
				</a>
				<a
					href="#workflow"
					class="hidden text-xs font-semibold text-zinc-400 transition-colors hover:text-zinc-100 sm:inline-block"
				>
					How It Works
				</a>
				<a
					href={resolve('/(app)/auth')}
					class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
				>
					Open Lab <ArrowRight class="h-3.5 w-3.5" />
				</a>
			</div>
		</div>
	</header>

	<!-- Hero + Live Playable Sandbox -->
	<section id="sandbox" class="border-b border-zinc-800/80 px-6 py-14 md:py-20 lg:px-12">
		<div class="mx-auto max-w-7xl">
			<div class="mx-auto mb-12 max-w-3xl text-center">
				<div
					class="mb-4 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1 font-mono text-[11px] font-semibold text-amber-300"
				>
					<span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
					FR STUDIOS // ZERO-SDK PLAYTEST LAB
				</div>

				<h1
					class="text-4xl font-extrabold tracking-tight text-zinc-100 sm:text-5xl md:text-6xl"
				>
					Drop a WebGL build. Pin what&apos;s broken or fun.
				</h1>

				<p class="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
					No SDK setup. No corporate analytics bloat. Upload a <code
						class="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-amber-300">.zip</code
					>, send a link, and let testers hit <kbd
						class="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-zinc-200"
						>F8</kbd
					> to capture canvas screenshots, timestamps, FPS, and errors directly into your lab.
				</p>

				<div class="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
					<a
						href={resolve('/(app)/auth')}
						class="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 px-6 py-3 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
					>
						Upload Your Build Free <ArrowRight class="h-4 w-4" />
					</a>
					<span class="font-mono text-xs text-zinc-500">
						Try pressing <span class="text-zinc-300">F8</span> inside the live sandbox below ↓
					</span>
				</div>
			</div>

			<!-- Side-by-Side Live Demo & Real-Time Pin Feed -->
			<div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
				<!-- Left: Real /play/demo Iframe -->
				<div
					class="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl lg:col-span-7"
				>
					<div
						class="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/90 px-4 py-2.5 font-mono text-[11px]"
					>
						<div class="flex items-center gap-2">
							<span class="h-2 w-2 rounded-full bg-emerald-400"></span>
							<span class="font-bold text-zinc-200">SANDBOX // /play/demo</span>
						</div>
						<div class="flex items-center gap-3 text-zinc-400">
							<span>{formatElapsed(liveElapsed)}</span>
							<span class="text-emerald-400">{liveFps} FPS</span>
						</div>
					</div>
					<iframe
						src="/play/demo"
						title="IsItFun Live Playtest Sandbox"
						class="h-[440px] w-full border-0 bg-zinc-950"
					></iframe>
				</div>

				<!-- Right: Real-Time Pin & Verdict Feed -->
				<div
					class="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/80 lg:col-span-5"
				>
					<div
						class="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/80 px-4 py-2.5 font-mono text-[11px]"
					>
						<span class="inline-flex items-center gap-1.5 font-bold text-amber-400">
							<Terminal class="h-3.5 w-3.5" /> LIVE DEVKIT FEED
						</span>
						<span class="text-zinc-500">{demoPins.length} pins · {liveErrors} err</span>
					</div>

					<div class="flex-1 space-y-3 overflow-y-auto p-4">
						{#if latestVerdict}
							<div
								class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 font-mono text-xs"
							>
								<div class="flex items-center justify-between text-emerald-300">
									<span class="font-bold uppercase">Verdict Received: {latestVerdict.sentiment}</span>
									<Sparkles class="h-3.5 w-3.5" />
								</div>
								{#if latestVerdict.comment}
									<p class="mt-1.5 font-sans text-xs text-zinc-200">“{latestVerdict.comment}”</p>
								{/if}
							</div>
						{/if}

						{#if demoPins.length === 0}
							<div
								class="flex h-full min-h-[340px] flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 bg-zinc-950/50 p-6 text-center"
							>
								<Pin class="mb-3 h-7 w-7 text-amber-400/70" />
								<p class="text-xs font-bold text-zinc-200">Waiting for your first Pin</p>
								<p class="mt-1.5 max-w-xs text-xs leading-relaxed text-zinc-500">
									Click inside the Ping Pong canvas and hit <strong class="text-amber-300"
										>Pin Moment (F8)</strong
									> or <strong class="text-zinc-300">Verdict</strong> in the bottom-right HUD to
									watch screenshots &amp; telemetry appear here instantly.
								</p>
							</div>
						{:else}
							{#each demoPins as pin (pin.id)}
								<div class="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/90">
									{#if pin.previewUrl}
										<img
											src={pin.previewUrl}
											alt="Captured demo moment"
											class="h-36 w-full border-b border-zinc-800 bg-black object-contain"
										/>
									{/if}
									<div class="p-3">
										<div class="flex items-center justify-between font-mono text-[11px]">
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
											<span class="text-zinc-400">
												{formatElapsed(pin.elapsedSec)} · {pin.fps} FPS
											</span>
										</div>
										<p class="mt-2 text-xs text-zinc-200">
											{pin.note || 'Moment pinned with zero-SDK canvas snapshot.'}
										</p>
									</div>
								</div>
							{/each}
						{/if}
					</div>
				</div>
			</div>
		</div>
	</section>

	<!-- 3-Step Workflow -->
	<section id="workflow" class="px-6 py-16 lg:px-12">
		<div class="mx-auto max-w-7xl">
			<div class="grid grid-cols-1 gap-6 md:grid-cols-3">
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
					<div
						class="mb-4 flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400"
					>
						<Layers class="h-4 w-4" />
					</div>
					<div class="font-mono text-[10px] font-bold text-zinc-500 uppercase">Step 01</div>
					<h2 class="mt-1 text-base font-bold text-zinc-100">Drop a WebGL .zip</h2>
					<p class="mt-2 text-xs leading-relaxed text-zinc-400">
						Upload Godot, Unity, Phaser, or HTML5 builds straight to Cloudflare R2. The DevKit HUD
						and WebGL frame patch are injected automatically.
					</p>
				</div>

				<div class="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
					<div
						class="mb-4 flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
					>
						<Pin class="h-4 w-4" />
					</div>
					<div class="font-mono text-[10px] font-bold text-zinc-500 uppercase">Step 02</div>
					<h2 class="mt-1 text-base font-bold text-zinc-100">Testers Pin with F8</h2>
					<p class="mt-2 text-xs leading-relaxed text-zinc-400">
						Whenever a bug or confusing jump happens, testers hit F8 to attach an exact screenshot,
						timestamp, FPS, and the last 10 console errors.
					</p>
				</div>

				<div class="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
					<div
						class="mb-4 flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10 text-sky-400"
					>
						<GitCompare class="h-4 w-4" />
					</div>
					<div class="font-mono text-[10px] font-bold text-zinc-500 uppercase">Step 03</div>
					<h2 class="mt-1 text-base font-bold text-zinc-100">Diff v1 vs v2</h2>
					<p class="mt-2 text-xs leading-relaxed text-zinc-400">
						Every pin and session tags the active build automatically so you see if your latest
						patch actually boosted playtime and Fun verdicts.
					</p>
				</div>
			</div>
		</div>
	</section>

	<Footer />
</div>
