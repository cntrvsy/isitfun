<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<footer
	class="mt-auto border-t border-zinc-800/80 bg-zinc-950/90 px-6 py-6 text-zinc-400 backdrop-blur-md lg:px-12"
>
	<div
		class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row"
	>
		<div class="flex items-center gap-3">
			<img
				src="/FRLOGO_black.png"
				alt="FR Studios Logo"
				class="h-8 w-8 invert opacity-80 transition-opacity duration-200 hover:opacity-100"
			/>
			<div class="flex items-center gap-2 text-xs text-zinc-500">
				<span class="font-mono font-semibold text-zinc-300">FR STUDIOS</span>
				<span>·</span>
				<span>© {new Date().getFullYear()} IsItFun Lab</span>
			</div>
		</div>

		<nav class="flex items-center gap-5 text-xs">
			<a
				href={resolve('/(website)/privacy')}
				class="text-zinc-500 transition-colors hover:text-zinc-200"
			>
				Privacy
			</a>
			<a
				href={resolve('/(website)/terms')}
				class="text-zinc-500 transition-colors hover:text-zinc-200"
			>
				Terms
			</a>
			<a
				aria-label="Bluesky"
				href="https://bsky.app/profile/cntrvsy.bsky.social"
				target="_blank"
				rel="noopener noreferrer"
				class="text-zinc-500 transition-colors hover:text-amber-400"
			>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					width="15"
					height="15"
					fill="currentColor"
					viewBox="0 0 16 16"
				>
					<path
						d="M3.468 1.948C5.303 3.325 7.276 6.118 8 7.616c.725-1.498 2.698-4.29 4.532-5.668C13.855.955 16 .186 16 2.632c0 .489-.28 4.105-.444 4.692-.572 2.04-2.653 2.561-4.504 2.246 3.236.551 4.06 2.375 2.281 4.2-3.376 3.464-4.852-.87-5.23-1.98-.07-.204-.103-.3-.103-.218 0-.081-.033.014-.102.218-.379 1.11-1.855 5.444-5.231 1.98-1.778-1.825-.955-3.65 2.28-4.2-1.85.315-3.932-.205-4.503-2.246C.28 6.737 0 3.12 0 2.632 0 .186 2.145.955 3.468 1.948"
					/>
				</svg>
			</a>
		</nav>
	</div>
</footer>
