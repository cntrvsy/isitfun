<script lang="ts">
	import '../layout.css';
	import favicon from '#lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div
	class="relative min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100 antialiased selection:bg-amber-400/20 selection:text-amber-200"
>
	<!-- Tactile Dark DevKit grid & warm signal glow -->
	<div class="pointer-events-none fixed inset-0 -z-50 overflow-hidden" aria-hidden="true">
		<div
			class="absolute inset-0 bg-[radial-gradient(ellipse_75%_50%_at_50%_-10%,rgba(251,191,36,0.10),transparent_65%)]"
		></div>
		<div class="devkit-grid absolute inset-0 opacity-60"></div>
	</div>

	<div class="relative z-10 flex min-h-screen flex-col">
		{@render children()}
	</div>
</div>
