<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Footer from '#lib/components/Footer.svelte';
	import { ArrowRight, Pin, Terminal, Check } from '@lucide/svelte';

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

	function formatVerdictLabel(sentiment: DemoVerdict['sentiment']): string {
		if (sentiment === 'fun') return 'Fun';
		if (sentiment === 'neutral') return 'Okay';
		return 'Not Fun';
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
	<title>IsItFun — Browser Playtest Links, Bug Pins & Build Diffs</title>
	<meta
		name="description"
		content="Upload a zipped browser build, share one link, and let testers pin exact screenshots, timestamps, FPS, and console errors—with no SDK setup and no tester accounts."
	/>
</svelte:head>

<div class="flex min-h-screen flex-col text-zinc-100">
	<!-- Top Navigation -->
	<header class="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
		<div class="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5 lg:px-8">
			<div class="flex items-center gap-3">
				<a href={resolve('/(website)')} class="flex items-center gap-2.5">
					<span
						class="flex h-7 w-7 items-center justify-center rounded-md border border-amber-500/30 bg-amber-500/10"
						aria-hidden="true"
					>
						<span class="h-2.5 w-2.5 rounded-xs bg-amber-400"></span>
					</span>
					<span class="text-sm font-bold tracking-tight text-zinc-100">IsItFun</span>
				</a>
				<span
					class="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-400"
				>
					Beta
				</span>
			</div>

			<nav class="flex items-center gap-6">
				<a
					href="#sandbox"
					class="hidden text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-100 sm:inline-block"
				>
					Sandbox
				</a>
				<a
					href="#workflow"
					class="hidden text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-100 sm:inline-block"
				>
					Workflow
				</a>
				<a
					href="#testers"
					class="hidden text-sm font-medium text-zinc-400 transition-colors hover:text-zinc-100 sm:inline-block"
				>
					For Testers
				</a>
				<a
					href={resolve('/(app)/auth')}
					class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300"
				>
					Sign in <ArrowRight class="h-3.5 w-3.5" />
				</a>
			</nav>
		</div>
	</header>

	<!-- Hero -->
	<section class="px-6 pt-14 pb-10 md:pt-20 md:pb-12 lg:px-8">
		<div class="mx-auto max-w-6xl">
			<div class="max-w-3xl">
				<p class="font-mono text-xs font-medium tracking-wide text-amber-400">
					Browser playtesting for HTML5 &amp; WebGL builds
				</p>

				<h1
					class="mt-3 text-3xl font-extrabold tracking-tight text-zinc-100 sm:text-5xl sm:leading-[1.1]"
				>
					Playtest links with built-in bug pins and build diffs.
				</h1>

				<p class="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400">
					Upload a zipped browser build, share one link, and let testers pin exact screenshots,
					timestamps, FPS, and console errors—with no SDK setup and no tester accounts.
				</p>

				<div class="mt-7 flex flex-wrap items-center gap-3">
					<a
						href={resolve('/(app)/auth')}
						class="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-300"
					>
						Start a playtest <ArrowRight class="h-4 w-4" />
					</a>
					<a
						href="#sandbox"
						class="inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-800/80"
					>
						Try the live sandbox
					</a>
				</div>

				<div
					class="mt-7 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-zinc-500"
				>
					<span>Unity · Godot · Phaser · Three.js · HTML5</span>
					<span class="text-zinc-700" aria-hidden="true">/</span>
					<span>No tester sign-up</span>
					<span class="text-zinc-700" aria-hidden="true">/</span>
					<span>Open beta</span>
				</div>
			</div>
		</div>
	</section>

	<!-- Side-by-Side Interactive Sandbox & Session Output -->
	<section id="sandbox" class="border-b border-zinc-800/80 px-6 pb-16 lg:px-8">
		<div class="mx-auto max-w-6xl">
			<div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
				<!-- Left: /play/demo Viewport -->
				<div
					class="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/90 lg:col-span-7 lg:h-[460px]"
				>
					<div
						class="flex h-10 shrink-0 items-center justify-between border-b border-zinc-800 bg-zinc-950 px-4 font-mono text-[11px]"
					>
						<div class="flex items-center gap-2">
							<span class="h-2 w-2 rounded-full bg-emerald-400"></span>
							<span class="font-semibold text-zinc-300">play/demo</span>
						</div>
						<div class="flex items-center gap-3 text-zinc-400">
							<span>{formatElapsed(liveElapsed)}</span>
							<span class="text-emerald-400">{liveFps} FPS</span>
						</div>
					</div>
					<iframe
						src="/play/demo"
						title="IsItFun Live Playtest Sandbox"
						class="h-[420px] w-full flex-1 border-0 bg-zinc-950"
					></iframe>
				</div>

				<!-- Right: Live Session Output -->
				<div
					class="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/70 lg:col-span-5 lg:h-[460px]"
				>
					<div
						class="flex h-10 shrink-0 items-center justify-between border-b border-zinc-800 bg-zinc-950 px-4 font-mono text-[11px]"
					>
						<span class="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
							<Terminal class="h-3.5 w-3.5 text-amber-400" /> Session Output
						</span>
						<span class="text-zinc-400">{demoPins.length} pins · {liveErrors} errors</span>
					</div>

					<div class="flex-1 space-y-3 overflow-y-auto p-4">
						{#if latestVerdict}
							<div
								class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm"
							>
								<div
									class="flex items-center justify-between font-mono text-[11px] font-semibold text-emerald-300"
								>
									<span>Verdict · {formatVerdictLabel(latestVerdict.sentiment)}</span>
									<span class="text-emerald-400">Recorded</span>
								</div>
								{#if latestVerdict.comment}
									<p class="mt-1.5 text-sm text-zinc-200">“{latestVerdict.comment}”</p>
								{/if}
							</div>
						{/if}

						{#if demoPins.length === 0}
							<div
								class="flex h-full min-h-[300px] flex-col justify-center rounded-lg border border-dashed border-zinc-800 bg-zinc-950/50 p-6"
							>
								<div class="mb-3 flex items-center gap-2">
									<Pin class="h-4 w-4 text-amber-400" />
									<span class="text-sm font-semibold text-zinc-200">Live capture preview</span>
								</div>
								<ol class="space-y-2.5 text-sm leading-relaxed text-zinc-400">
									<li>
										<span class="font-mono text-xs text-zinc-500">1.</span> Click
										<strong class="font-semibold text-zinc-200">Start Demo</strong> in the sandbox
										(optional: click
										<strong class="font-semibold text-zinc-200">Simulate Error</strong> to trigger a
										runtime log).
									</li>
									<li>
										<span class="font-mono text-xs text-zinc-500">2.</span> Click
										<strong class="font-semibold text-amber-300">Pin Moment</strong> (or
										<strong class="font-semibold text-zinc-200">Verdict</strong>) in the
										bottom-right overlay to see the captured canvas frame, FPS, and errors appear
										here immediately.
									</li>
								</ol>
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
									<div class="p-3.5">
										<div class="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
											<div class="flex items-center gap-2">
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
												{#if pin.recentLogsCount > 0}
													<span
														class="rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300"
													>
														{pin.recentLogsCount} logs
													</span>
												{/if}
											</div>
											<span class="text-zinc-400">
												{formatElapsed(pin.elapsedSec)} · {pin.fps} FPS
											</span>
										</div>
										<p class="mt-2 text-sm text-zinc-200">
											{pin.note || 'Moment pinned without a text note.'}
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

	<!-- Workflow -->
	<section id="workflow" class="border-b border-zinc-800/80 px-6 py-16 lg:px-8">
		<div class="mx-auto max-w-6xl">
			<div class="mb-10 max-w-2xl">
				<p class="font-mono text-xs font-semibold tracking-wider text-zinc-500 uppercase">
					Workflow
				</p>
				<h2 class="mt-2 text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
					Built around the loop between patches.
				</h2>
			</div>

			<div class="grid grid-cols-1 gap-5 md:grid-cols-3">
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
					<div class="font-mono text-xs font-semibold text-amber-400">01</div>
					<h3 class="mt-2.5 text-base font-bold text-zinc-100">Package &amp; host</h3>
					<p class="mt-2 text-sm leading-relaxed text-zinc-400">
						Upload any browser <code class="font-mono text-xs text-zinc-200">.zip</code> containing
						<code class="font-mono text-xs text-zinc-200">index.html</code>. Keep access public or
						gate waves with access keys.
					</p>
				</div>

				<div class="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
					<div class="font-mono text-xs font-semibold text-emerald-400">02</div>
					<h3 class="mt-2.5 text-base font-bold text-zinc-100">Capture in context</h3>
					<p class="mt-2 text-sm leading-relaxed text-zinc-400">
						Testers click Pin Moment to attach a canvas screenshot, session timestamp, FPS, and
						the last 10 console warnings or errors.
					</p>
				</div>

				<div class="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
					<div class="font-mono text-xs font-semibold text-sky-400">03</div>
					<h3 class="mt-2.5 text-base font-bold text-zinc-100">Compare builds</h3>
					<p class="mt-2 text-sm leading-relaxed text-zinc-400">
						Sessions and pins tag the active version automatically so you can compare playtime,
						crash rates, and verdicts across builds—and roll back in one click.
					</p>
				</div>
			</div>
		</div>
	</section>

	<!-- Developer vs. Tester Split -->
	<section id="testers" class="border-b border-zinc-800/80 px-6 py-16 lg:px-8">
		<div class="mx-auto max-w-6xl">
			<div class="grid grid-cols-1 gap-6 md:grid-cols-2">
				<div class="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 sm:p-7">
					<p class="font-mono text-xs font-semibold tracking-wider text-amber-400 uppercase">
						For developers
					</p>
					<h3 class="mt-2 text-lg font-bold text-zinc-100">
						Structured bug reports without nagging testers.
					</h3>
					<ul class="mt-5 space-y-3 text-sm text-zinc-300">
						<li class="flex items-start gap-2.5">
							<Check class="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
							<span>Versioned builds with 1-click rollback when a patch regresses</span>
						</li>
						<li class="flex items-start gap-2.5">
							<Check class="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
							<span>Timestamped screenshot pins paired with console error tails</span>
						</li>
						<li class="flex items-start gap-2.5">
							<Check class="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
							<span>Browser and GPU session metadata with full JSON export</span>
						</li>
						<li class="flex items-start gap-2.5">
							<Check class="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
							<span>
								Optional <code class="font-mono text-xs text-zinc-200">window.IsItFun.log()</code>
								bridge for custom engine events
							</span>
						</li>
					</ul>
				</div>

				<div class="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 sm:p-7">
					<p class="font-mono text-xs font-semibold tracking-wider text-emerald-400 uppercase">
						For testers
					</p>
					<h3 class="mt-2 text-lg font-bold text-zinc-100">
						Open the link, play, and flag issues in seconds.
					</h3>
					<ul class="mt-5 space-y-3 text-sm text-zinc-300">
						<li class="flex items-start gap-2.5">
							<Check class="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
							<span>Single link in any desktop or mobile browser</span>
						</li>
						<li class="flex items-start gap-2.5">
							<Check class="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
							<span>Zero account sign-up or installer downloads</span>
						</li>
						<li class="flex items-start gap-2.5">
							<Check class="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
							<span>Unobtrusive overlay with one-click Pin Moment &amp; Verdict</span>
						</li>
						<li class="flex items-start gap-2.5">
							<Check class="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
							<span>Neutral 3-choice rating with no pre-selected bias</span>
						</li>
					</ul>
				</div>
			</div>
		</div>
	</section>

	<!-- Closing CTA -->
	<section class="px-6 py-16 lg:px-8">
		<div class="mx-auto max-w-6xl">
			<div
				class="flex flex-col justify-between gap-6 rounded-xl border border-zinc-800 bg-zinc-900/60 p-7 sm:flex-row sm:items-center sm:p-9"
			>
				<div>
					<h2 class="text-xl font-bold tracking-tight text-zinc-100">
						Ready to test your next build?
					</h2>
					<p class="mt-1.5 text-sm text-zinc-400">
						Sign in with GitHub or Google to create a project and share a playtest link. Currently
						in open beta.
					</p>
				</div>
				<a
					href={resolve('/(app)/auth')}
					class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-300"
				>
					Sign in to IsItFun <ArrowRight class="h-4 w-4" />
				</a>
			</div>
		</div>
	</section>

	<Footer />
</div>
