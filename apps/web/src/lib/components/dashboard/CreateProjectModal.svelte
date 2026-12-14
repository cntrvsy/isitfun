<script lang="ts">
	import { enhance } from '$app/forms';
	import { X, Lock, Globe, AlertCircle } from '@lucide/svelte';

	let { show = $bindable(false) } = $props<{ show?: boolean }>();
	let errorMessage = $state<string | null>(null);
	let isSubmitting = $state(false);
	let accessMode = $state<'key_gated' | 'public'>('key_gated');

	function closeModal() {
		show = false;
		errorMessage = null;
		accessMode = 'key_gated';
	}
</script>

<svelte:window
	onkeydown={(e) => {
		if (show && e.key === 'Escape') {
			closeModal();
		}
	}}
/>

{#if show}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="create-project-title"
		tabindex="-1"
		onclick={(e) => {
			if (e.target === e.currentTarget) closeModal();
		}}
		class="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm"
	>
		<div
			class="relative w-full max-w-lg overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-2xl"
		>
			<header
				class="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/70 px-6 py-4"
			>
				<h3 id="create-project-title" class="text-sm font-bold tracking-tight text-zinc-100">
					New Project
				</h3>
				<button
					type="button"
					onclick={closeModal}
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
							closeModal();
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
						placeholder="e.g. Neon Drift Prototype"
						class="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:border-amber-400 focus:ring-0 focus:outline-none"
						required
					/>
				</div>

				<fieldset class="space-y-2">
					<legend
						class="font-mono text-[11px] font-semibold tracking-wider text-zinc-400 uppercase"
					>
						Access Mode
					</legend>
					<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
						<label
							class="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 transition-colors {accessMode === 'key_gated'
								? 'border-amber-400/60 bg-amber-500/10'
								: 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'}"
						>
							<input
								type="radio"
								name="accessMode"
								value="key_gated"
								bind:group={accessMode}
								class="mt-0.5 text-amber-400 focus:ring-amber-400"
							/>
							<div>
								<span class="flex items-center gap-1.5 text-xs font-bold text-zinc-100">
									<Lock class="h-3.5 w-3.5 text-amber-400" /> Key-gated
								</span>
								<span class="mt-1 block text-[11px] leading-relaxed text-zinc-400">
									Generates a 100-use invite key automatically.
								</span>
							</div>
						</label>

						<label
							class="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 transition-colors {accessMode === 'public'
								? 'border-emerald-400/60 bg-emerald-500/10'
								: 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'}"
						>
							<input
								type="radio"
								name="accessMode"
								value="public"
								bind:group={accessMode}
								class="mt-0.5 text-emerald-400 focus:ring-emerald-400"
							/>
							<div>
								<span class="flex items-center gap-1.5 text-xs font-bold text-zinc-100">
									<Globe class="h-3.5 w-3.5 text-emerald-400" /> Public link
								</span>
								<span class="mt-1 block text-[11px] leading-relaxed text-zinc-400">
									Anyone with the playtest URL can launch immediately.
								</span>
							</div>
						</label>
					</div>
				</fieldset>

				<footer class="flex items-center justify-end gap-2 border-t border-zinc-800 pt-4">
					<button
						type="button"
						onclick={closeModal}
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
