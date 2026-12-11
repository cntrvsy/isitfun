<script lang="ts">
	import '../layout.css';
	import favicon from '#lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div
	class="relative min-h-screen bg-zinc-950 text-zinc-100 antialiased selection:bg-amber-400/20 selection:text-amber-200"
>
	<div
		class="devkit-grid pointer-events-none fixed inset-0 -z-50 mask-[radial-gradient(ellipse_70%_55%_at_50%_0%,#000_65%,transparent_100%)] opacity-45"
		aria-hidden="true"
	></div>

	<div class="relative z-10 flex min-h-screen flex-col">
		{@render children()}
	</div>
</div>
