<script lang="ts">
	import Footer from '#lib/components/Footer.svelte';
	import { resolve } from '$app/paths';
	import { ArrowLeft } from '@lucide/svelte';
</script>

<svelte:head>
	<title>Privacy Policy | IsItFun</title>
	<meta name="description" content="Privacy Policy and data processing practices on IsItFun." />
</svelte:head>

<div class="flex min-h-screen flex-col text-zinc-100">
	<header class="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
		<div class="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5 lg:px-8">
			<a
				href={resolve('/(website)')}
				class="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-zinc-100"
			>
				<ArrowLeft class="h-4 w-4" /> Back to IsItFun
			</a>
			<span class="font-mono text-xs font-bold text-zinc-300">ISITFUN // LEGAL</span>
		</div>
	</header>

	<main class="mx-auto mt-10 w-full max-w-3xl flex-1 px-6 pb-24">
		<div class="mb-8">
			<span class="font-mono text-xs font-semibold tracking-wider text-amber-400 uppercase"
				>Legal</span
			>
			<h1 class="mt-1 text-3xl font-extrabold tracking-tight text-zinc-100">Privacy Policy</h1>
			<p class="mt-2 font-mono text-xs text-zinc-500">Last updated: December 11, 2026</p>
		</div>

		<div
			class="space-y-8 rounded-xl border border-zinc-800 bg-zinc-900/70 p-8 text-xs leading-relaxed text-zinc-400"
		>
			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					1. Information We Collect
				</h2>
				<p class="mt-2">
					We collect two categories of information: <strong class="text-zinc-200">Account Data</strong>
					(name, email, and OAuth identifier provided by GitHub or Google) and
					<strong class="text-zinc-200">Playtest Telemetry &amp; Pins</strong> (anonymized frame rates,
					GPU renderer strings, browser errors, playtest verdicts, and tester-captured canvas screenshots).
				</p>
			</section>

			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					2. How Telemetry &amp; Pins Are Processed
				</h2>
				<p class="mt-2">
					Playtester telemetry is buffered on Cloudflare Edge Durable Objects and stored in Cloudflare
					D1 and private R2 storage. We do not track personally identifiable information of
					playtesters. Captured screenshots and session logs are accessible only to the project owner
					and platform administrators.
				</p>
			</section>

			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					3. Cookies &amp; Session Storage
				</h2>
				<p class="mt-2">
					IsItFun uses essential HTTP-only cookies for developer session authentication and
					key-gated playtest authorization (`play_key_*`, `play_session_*`). We do not use
					third-party advertising or tracking cookies.
				</p>
			</section>

			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					4. Infrastructure Providers
				</h2>
				<ul class="mt-3 list-disc space-y-1.5 pl-5 text-zinc-400">
					<li>
						<strong class="text-zinc-200">Cloudflare:</strong> Edge Workers, Durable Objects, D1 SQLite,
						and R2 storage.
					</li>
					<li>
						<strong class="text-zinc-200">Sentry:</strong> Error monitoring and performance diagnostics.
					</li>
					<li>
						<strong class="text-zinc-200">Resend:</strong> Transactional email notifications.
					</li>
				</ul>
			</section>

			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					5. Data Retention &amp; Deletion
				</h2>
				<p class="mt-2">
					Session telemetry logs automatically expire after 30 days. Developers can permanently purge
					any pin, session, build, or entire project (including R2 assets and screenshots) at any time
					from the Playtest Lab console.
				</p>
			</section>
		</div>
	</main>

	<Footer />
</div>
