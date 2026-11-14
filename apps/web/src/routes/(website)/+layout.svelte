<script lang="ts">
	import '../layout.css';
	import favicon from '#lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div
	class="relative min-h-screen overflow-x-hidden bg-[#f8f7ff] text-slate-800 antialiased selection:bg-purple-200 selection:text-purple-900"
>
	<!-- Lightweight CSS grid & radial ambient backdrop -->
	<div class="pointer-events-none fixed inset-0 -z-50 overflow-hidden" aria-hidden="true">
		<div
			class="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(139,92,246,0.14),transparent_55%)]"
		></div>
		<div
			class="absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.08)_1px,transparent_1px)] bg-[size:32px_32px]"
		></div>
	</div>

	<!-- Layout Main Content Container -->
	<div class="relative z-10 flex min-h-screen flex-col">
		{@render children()}
	</div>
</div>
