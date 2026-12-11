<script lang="ts">
	import Footer from '#lib/components/Footer.svelte';
	import { resolve } from '$app/paths';
	import { ArrowLeft } from '@lucide/svelte';
</script>

<svelte:head>
	<title>Terms of Service | IsItFun</title>
	<meta
		name="description"
		content="Terms of Service and conditions for using the IsItFun Playtest Lab."
	/>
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
			<h1 class="mt-1 text-3xl font-extrabold tracking-tight text-zinc-100">Terms of Service</h1>
			<p class="mt-2 font-mono text-xs text-zinc-500">Last updated: December 11, 2026</p>
		</div>

		<div
			class="space-y-8 rounded-xl border border-zinc-800 bg-zinc-900/70 p-8 text-xs leading-relaxed text-zinc-400"
		>
			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					1. Acceptance of Terms
				</h2>
				<p class="mt-2">
					By signing in, uploading game builds, or participating in a playtest on IsItFun ("the
					Service"), you agree to these Terms of Service.
				</p>
			</section>

			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					2. Developer IP &amp; Game Builds
				</h2>
				<p class="mt-2">
					You retain 100% intellectual property ownership of all games, builds, visuals, audio, and
					assets uploaded to IsItFun. You grant IsItFun a limited, non-exclusive license solely to
					host, stream to authorized playtesters, and collect playtest pins and telemetry on your
					behalf.
				</p>
			</section>

			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					3. Acceptable Use
				</h2>
				<p class="mt-2">
					You agree not to upload malware, keyloggers, cryptominers, or content that violates
					applicable laws or third-party rights. Builds found in violation will be removed immediately.
				</p>
			</section>

			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					4. Free Public Beta &amp; Fair Usage
				</h2>
				<p class="mt-2">
					During the Free Public Beta, hosted builds are capped at 250 MB per ZIP archive and raw
					session logs are retained for 30 days. FR Studios may adjust beta storage and rate limits to
					maintain platform stability.
				</p>
			</section>

			<section>
				<h2 class="text-sm font-bold tracking-wider text-zinc-100 uppercase">
					5. Limitation of Liability
				</h2>
				<p class="mt-2">
					The Service is provided "as is" without warranty of any kind. FR Studios is not liable for
					lost data or indirect damages resulting from service interruptions or playtest outages.
				</p>
			</section>
		</div>
	</main>

	<Footer />
</div>
