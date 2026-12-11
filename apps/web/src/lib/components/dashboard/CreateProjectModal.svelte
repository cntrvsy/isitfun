<script lang="ts">
	import { enhance } from '$app/forms';
	import { X, KeyRound, AlertCircle } from '@lucide/svelte';

	let { show = $bindable(false) } = $props<{ show?: boolean }>();
	let errorMessage = $state<string | null>(null);
	let isSubmitting = $state(false);
</script>

{#if show}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm"
	>
		<div class="relative w-full max-w-lg overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl">
			<header class="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/70 px-6 py-4">
				<h3 class="text-sm font-bold tracking-tight text-zinc-100">Create New Playtest</h3>
				<button
					type="button"
					onclick={() => {
						show = false;
						errorMessage = null;
					}}
					class="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
					aria-label="Close modal"
				>
					<X class="h-4 w-4" />
				</button>
			</header>

			<form
				method="POST"
				action="?/createProject"
				use:enhance={() => {
					isSubmitting = true;
					errorMessage = null;
					return async ({ result, update, formElement }) => {
						isSubmitting = false;
						if (result.type === 'failure') {
							errorMessage =
								(result.data && typeof result.data === 'object' && 'error' in result.data
									? String(result.data.error)
									: null) || 'Failed to create project.';
						} else if (result.type === 'success' || result.type === 'redirect') {
							show = false;
							formElement.reset();
						}
						await update();
					};
				}}
				class="space-y-5 p-6"
			>
				{#if errorMessage}
					<div
						class="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
					>
						<AlertCircle class="h-4 w-4 shrink-0" />
						<span>{errorMessage}</span>
					</div>
				{/if}

				<div>
					<label
						class="mb-1.5 block font-mono text-[11px] font-semibold tracking-wider text-zinc-400 uppercase"
						for="project-name"
					>
						Project Name
					</label>
					<input
						id="project-name"
						name="name"
						type="text"
						placeholder="e.g. My Amazing Platformer"
						class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-xs text-zinc-100 placeholder-zinc-600 focus:border-amber-400 focus:ring-0 focus:outline-none"
						required
					/>
				</div>

				<div class="rounded-lg border border-zinc-800 bg-zinc-950/70 p-4">
					<div class="flex items-start gap-3">
						<KeyRound class="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
						<div>
							<span class="block text-xs font-bold text-zinc-200">Access Key Protection</span>
							<span class="mt-0.5 block text-[11px] leading-relaxed text-zinc-400">
								A default playtest access key (100 uses) is generated automatically. Switch to Public
								mode or mint wave keys anytime inside the project lab.
							</span>
						</div>
					</div>
				</div>

				<footer class="flex items-center justify-end gap-2 border-t border-zinc-800 pt-4">
					<button
						type="button"
						onclick={() => {
							show = false;
							errorMessage = null;
						}}
						class="rounded-lg px-4 py-2 text-xs font-semibold text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={isSubmitting}
						class="rounded-lg bg-amber-400 px-5 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-50"
					>
						{isSubmitting ? 'Creating...' : 'Create Project'}
					</button>
				</footer>
			</form>
		</div>
	</div>
{/if}
