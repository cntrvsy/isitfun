<script lang="ts">
	import { Copy, Check, Shield, Clock } from '@lucide/svelte';

	interface Props {
		origin: string;
		projectId?: string;
	}

	let { origin, projectId = 'YOUR_PROJECT_ID' }: Props = $props();

	let activeGuideTab = $state<'js' | 'godot' | 'unity' | 'phaser'>('js');
	let copiedSnippet = $state(false);

	const snippets: Record<'js' | 'godot' | 'unity' | 'phaser', string> = {
		js: `// Native JS / HTML5 Canvas\nwindow.IsItFun?.log("level_complete", {\n  level_id: "world_1_1",\n  score: 12500\n});`,
		godot: `# Godot 4 GDScript Web Bridge\nfunc log_event(event_name: String, data: Dictionary):\n    if OS.has_feature("web"):\n        var js_code = "window.IsItFun?.log(%s, %s);" % [JSON.stringify(event_name), JSON.stringify(data)]\n        JavaScriptBridge.eval(js_code, true)`,
		unity: `// 1. Assets/Plugins/WebGL/IsItFunBridge.jslib\nmergeInto(LibraryManager.library, {\n  IsItFunLog: function(evtPtr, jsonPtr) {\n    var evt = UTF8ToString(evtPtr);\n    var data = JSON.parse(UTF8ToString(jsonPtr));\n    if (window.IsItFun) window.IsItFun.log(evt, data);\n  }\n});\n\n// 2. Unity C#\n[DllImport("__Internal")]\nprivate static extern void IsItFunLog(string eventName, string jsonPayload);`,
		phaser: `// Phaser 3 Scene Event Logging\nthis.events.on('score_changed', (newScore) => {\n    window.IsItFun?.log("score_update", { score: newScore });\n});`
	};

	async function copyCurrentSnippet() {
		try {
			await navigator.clipboard.writeText(snippets[activeGuideTab]);
			copiedSnippet = true;
			setTimeout(() => {
				copiedSnippet = false;
			}, 2000);
		} catch (err) {
			console.error('Failed to copy code snippet:', err);
		}
	}
</script>

<div class="rounded-xl border border-zinc-800 bg-zinc-900/70 p-6">
	<h2 class="text-sm font-bold tracking-tight text-zinc-100">Optional Engine Event Bridge</h2>
	<p class="mt-1 text-xs text-zinc-400">
		Screenshot pins, FPS tracking, and crash capture already work automatically with zero code. Use
		<code class="rounded bg-zinc-950 px-1 py-0.5 font-mono text-amber-300">window.IsItFun.log</code>
		only if you want custom game-specific events inside session logs.
	</p>

	<div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
		<div class="space-y-5 lg:col-span-2">
			<div>
				<h3 class="font-mono text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
					1. Auto-Injected on Hosted Builds (External Self-Host Only)
				</h3>
				<div class="mt-2 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-3.5 font-mono text-xs text-zinc-300">
					<pre><code
							>&lt;script src="{origin}/assets/overlay-widget.js" data-project="{projectId}"&gt;&lt;/script&gt;</code
						></pre>
				</div>
			</div>

			<div>
				<div class="flex items-center justify-between">
					<h3 class="font-mono text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
						2. Engine Snippets
					</h3>
					<button
						type="button"
						onclick={copyCurrentSnippet}
						class="inline-flex items-center gap-1 text-xs font-semibold text-zinc-400 hover:text-amber-400"
					>
						{#if copiedSnippet}
							<Check class="h-3.5 w-3.5 text-emerald-400" /> Copied
						{:else}
							<Copy class="h-3.5 w-3.5" /> Copy
						{/if}
					</button>
				</div>

				<div class="mt-3 flex border-b border-zinc-800 font-mono text-xs">
					{#each [
						{ id: 'js', label: 'JavaScript' },
						{ id: 'godot', label: 'Godot 4' },
						{ id: 'unity', label: 'Unity WebGL' },
						{ id: 'phaser', label: 'Phaser' }
					] as tab (tab.id)}
						<button
							type="button"
							onclick={() => (activeGuideTab = tab.id as 'js' | 'godot' | 'unity' | 'phaser')}
							class="border-b-2 px-3.5 py-2 transition-colors {activeGuideTab === tab.id
								? 'border-amber-400 font-bold text-amber-300'
								: 'border-transparent text-zinc-500 hover:text-zinc-200'}"
						>
							{tab.label}
						</button>
					{/each}
				</div>

				<div class="mt-3 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs text-zinc-200">
					<pre><code>{snippets[activeGuideTab]}</code></pre>
				</div>
			</div>
		</div>

		<div class="space-y-4 rounded-xl border border-zinc-800 bg-zinc-950/70 p-5">
			<h3 class="font-mono text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
				Beta Lab Guards
			</h3>

			<div class="flex items-start gap-3">
				<Shield class="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
				<div>
					<h4 class="text-xs font-bold text-zinc-200">Loop Protection</h4>
					<p class="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
						Console capture throttles noisy render loops at 20 logs/sec so infinite frame errors won't
						freeze your browser.
					</p>
				</div>
			</div>

			<div class="flex items-start gap-3">
				<Clock class="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
				<div>
					<h4 class="text-xs font-bold text-zinc-200">30-Day Retention</h4>
					<p class="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
						Hosted builds keep the latest 5 versions active; session telemetry logs decay cleanly
						after 30 days.
					</p>
				</div>
			</div>
		</div>
	</div>
</div>
