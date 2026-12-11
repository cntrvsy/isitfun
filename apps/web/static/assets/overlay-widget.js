(function () {
	const scriptTag = document.currentScript;
	const projectId = scriptTag ? scriptTag.getAttribute('data-project') : null;
	const sessionToken = scriptTag ? scriptTag.getAttribute('data-session-token') : null;
	const gameBuildId = scriptTag ? scriptTag.getAttribute('data-build-id') : null;
	const buildVersion = scriptTag ? scriptTag.getAttribute('data-build-version') : null;

	if (!projectId) {
		console.warn('[IsItFun] Telemetry disabled: data-project attribute missing on script tag.');
		return;
	}

	let sessionId = sessionStorage.getItem('isitfun_session_id');
	if (!sessionId) {
		sessionId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2);
		sessionStorage.setItem('isitfun_session_id', sessionId);
	}

	const sessionStartedAt = Date.now();

	function getGpuRenderer() {
		try {
			const canvas = document.createElement('canvas');
			const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
			if (!gl) return null;
			const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
			return debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : null;
		} catch {
			return null;
		}
	}

	function computeDeviceHash() {
		try {
			const raw = [
				navigator.platform || '',
				navigator.hardwareConcurrency || '',
				window.screen.width + 'x' + window.screen.height,
				Intl.DateTimeFormat().resolvedOptions().timeZone || ''
			].join('|');
			let hash = 2166136261;
			for (let i = 0; i < raw.length; i++) {
				hash ^= raw.charCodeAt(i);
				hash = Math.imul(hash, 16777619);
			}
			return 'dev_' + (hash >>> 0).toString(16);
		} catch {
			return 'dev_unknown';
		}
	}

	const deviceSpecs = {
		hardwareConcurrency: navigator.hardwareConcurrency || null,
		deviceMemory: navigator.deviceMemory || null,
		screenResolution: `${window.screen.width}x${window.screen.height}`,
		gpuRenderer: getGpuRenderer()
	};
	const deviceHash = computeDeviceHash();

	// Live FPS tracker
	let frameCount = 0;
	let lastTime = performance.now();
	const fpsSamples = [];
	let currentFps = 60;
	let currentAvgFps = 60;
	let minFps = 60;

	function fpsLoop(now) {
		frameCount++;
		const delta = now - lastTime;
		if (delta >= 1000) {
			const fps = Math.round((frameCount * 1000) / delta);
			currentFps = fps;
			fpsSamples.push(fps);
			if (fpsSamples.length > 60) fpsSamples.shift();
			const sum = fpsSamples.reduce((a, b) => a + b, 0);
			currentAvgFps = Math.round(sum / fpsSamples.length);
			if (fps < minFps) minFps = fps;
			frameCount = 0;
			lastTime = now;
			updateHudFps();
		}
		requestAnimationFrame(fpsLoop);
	}
	requestAnimationFrame(fpsLoop);

	// Telemetry queues & rolling error buffer for Pins
	let logQueue = [];
	const recentLogs = [];
	let hasCrashed = false;
	let userFeedback = null;
	const MAX_QUEUE_SIZE = 25;
	let flushTimeout = null;
	let isFlushing = false;
	let logCountThisSecond = 0;
	let lastLogSecond = Math.floor(Date.now() / 1000);
	const MAX_LOGS_PER_SEC = 20;

	const _originalLog = window.console.log;
	const _originalWarn = window.console.warn;
	const _originalError = window.console.error;

	function formatArgs(args) {
		return args
			.map((arg) => {
				if (typeof arg === 'object' && arg !== null) {
					try {
						return JSON.stringify(arg);
					} catch {
						return String(arg);
					}
				}
				return String(arg);
			})
			.join(' ');
	}

	function pushRecentLog(entry) {
		recentLogs.push(entry);
		if (recentLogs.length > 10) recentLogs.shift();
	}

	function notifyParent(type, payload) {
		try {
			if (window.parent && window.parent !== window) {
				window.parent.postMessage({ type, ...payload }, '*');
			}
		} catch {
			// Ignore cross-origin postMessage restriction
		}
	}

	function flushTelemetry(isExiting = false) {
		if (logQueue.length === 0 && !isExiting && !userFeedback) return;

		const payload = {
			projectId,
			sessionId,
			sessionToken: sessionToken || undefined,
			gameBuildId: gameBuildId && gameBuildId !== 'demo-v1' ? gameBuildId : undefined,
			deviceHash,
			browserInfo: navigator.userAgent,
			logs: logQueue,
			hasCrashed,
			isExiting,
			avgFps: currentAvgFps,
			minFps,
			deviceSpecs,
			feedback: userFeedback
		};

		logQueue = [];
		if (flushTimeout) {
			clearTimeout(flushTimeout);
			flushTimeout = null;
		}

		const body = JSON.stringify(payload);
		isFlushing = true;
		try {
			if (isExiting && navigator.sendBeacon) {
				navigator.sendBeacon('/v1/telemetry', new Blob([body], { type: 'application/json' }));
			} else {
				fetch('/v1/telemetry', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body,
					keepalive: true
				}).catch(() => {});
			}
		} catch {
			// Fail silently
		} finally {
			setTimeout(() => {
				isFlushing = false;
			}, 100);
		}
	}

	function queueTelemetry(eventName, data) {
		if (isFlushing && (eventName === 'console.error' || eventName === 'error')) {
			return;
		}

		const currentSecond = Math.floor(Date.now() / 1000);
		if (currentSecond !== lastLogSecond) {
			lastLogSecond = currentSecond;
			logCountThisSecond = 0;
		}

		if (eventName.startsWith('console.') && ++logCountThisSecond > MAX_LOGS_PER_SEC) {
			if (logCountThisSecond === MAX_LOGS_PER_SEC + 1) {
				logQueue.push({
					event: 'console.warn',
					data: { message: '[IsItFun] Console log rate limit exceeded (>20/sec). Throttling.' },
					timestamp: Date.now()
				});
			}
			return;
		}

		const entry = {
			event: eventName,
			data: data || {},
			timestamp: Date.now()
		};
		logQueue.push(entry);

		if (
			eventName === 'console.warn' ||
			eventName === 'console.error' ||
			eventName === 'error' ||
			eventName === 'unhandledrejection'
		) {
			pushRecentLog(entry);
		}

		if (logQueue.length >= MAX_QUEUE_SIZE) {
			flushTelemetry(false);
		} else if (!flushTimeout) {
			flushTimeout = setTimeout(() => flushTelemetry(false), 2000);
		}
	}

	window.console.log = function (...args) {
		_originalLog.apply(window.console, args);
		if (args.length > 1 && (args[0] === '[IsItFun]' || args[0] === '[event]')) {
			const customEventName = String(args[1]);
			let customData = args[2] || {};
			if (typeof customData === 'string') {
				try {
					customData = JSON.parse(customData);
				} catch {
					customData = { detail: customData };
				}
			}
			queueTelemetry(customEventName, customData);
		} else {
			queueTelemetry('console.log', { message: formatArgs(args) });
		}
	};

	window.console.warn = function (...args) {
		_originalWarn.apply(window.console, args);
		queueTelemetry('console.warn', { message: formatArgs(args) });
	};

	window.console.error = function (...args) {
		_originalError.apply(window.console, args);
		queueTelemetry('console.error', { message: formatArgs(args) });
	};

	window.addEventListener('error', function (event) {
		hasCrashed = true;
		queueTelemetry('error', {
			message: event.message,
			filename: event.filename,
			lineno: event.lineno,
			colno: event.colno,
			stack: event.error ? event.error.stack : null
		});
	});

	window.addEventListener('unhandledrejection', function (event) {
		hasCrashed = true;
		queueTelemetry('unhandledrejection', {
			reason: String(event.reason),
			stack: event.reason && event.reason.stack ? event.reason.stack : null
		});
	});

	// Optional lightweight developer bridge
	window.IsItFun = {
		log: function (eventName, dataPayload = {}) {
			if (!eventName) return;
			queueTelemetry(eventName, dataPayload);
		},
		track: function (eventName, dataPayload = {}) {
			if (!eventName) return;
			queueTelemetry(eventName, dataPayload);
		},
		getFps: function () {
			return currentAvgFps;
		}
	};

	function formatElapsed(sec) {
		const m = Math.floor(sec / 60);
		const s = sec % 60;
		return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
	}

	async function captureCanvasFrame() {
		try {
			const canvases = Array.from(document.querySelectorAll('canvas'));
			let target = null;
			let maxArea = 0;
			for (const c of canvases) {
				const w = c.width || c.clientWidth || 0;
				const h = c.height || c.clientHeight || 0;
				if (w * h > maxArea) {
					maxArea = w * h;
					target = c;
				}
			}
			if (!target) return null;

			const srcW = target.width || target.clientWidth;
			const srcH = target.height || target.clientHeight;
			const scale = srcW > 1280 ? 1280 / srcW : 1;
			const outW = Math.max(1, Math.round(srcW * scale));
			const outH = Math.max(1, Math.round(srcH * scale));

			const offscreen = document.createElement('canvas');
			offscreen.width = outW;
			offscreen.height = outH;
			const ctx = offscreen.getContext('2d');
			if (!ctx) return null;
			ctx.drawImage(target, 0, 0, outW, outH);

			const blob = await new Promise((resolve) => {
				offscreen.toBlob(
					(b) => {
						if (b) return resolve(b);
						offscreen.toBlob((jpg) => resolve(jpg), 'image/jpeg', 0.8);
					},
					'image/webp',
					0.78
				);
			});

			if (!blob) return null;

			const dataUrl = await new Promise((resolve) => {
				const reader = new FileReader();
				reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
				reader.onerror = () => resolve(null);
				reader.readAsDataURL(blob);
			});

			return { blob, previewUrl: dataUrl || URL.createObjectURL(blob) };
		} catch {
			return null;
		}
	}

	// DevKit HUD + Modals (Shadow DOM)
	let hudFpsEl = null;

	function updateHudFps() {
		if (hudFpsEl) {
			hudFpsEl.textContent = `${currentFps} FPS`;
		}
		const elapsedSec = Math.max(0, Math.floor((Date.now() - sessionStartedAt) / 1000));
		notifyParent('isitfun:telemetry', {
			fps: currentFps,
			avgFps: currentAvgFps,
			elapsedSec,
			errorCount: recentLogs.length
		});
	}

	function injectDevKitHud() {
		if (document.getElementById('isitfun-devkit-host')) return;

		const host = document.createElement('div');
		host.id = 'isitfun-devkit-host';
		host.style.cssText =
			'position: fixed; z-index: 2147483647; bottom: 0; right: 0; pointer-events: auto;';

		const shadow = host.attachShadow({ mode: 'open' });
		const style = document.createElement('style');
		style.textContent = `
			* {
				box-sizing: border-box;
				font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
			}
			.mono {
				font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
			}
			.hud-bar {
				position: fixed;
				bottom: 14px;
				right: 14px;
				display: flex;
				align-items: center;
				gap: 6px;
				background: rgba(9, 9, 11, 0.94);
				border: 1px solid #27272a;
				border-radius: 10px;
				padding: 5px 6px;
				box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
				backdrop-filter: blur(8px);
			}
			.fps-readout {
				display: inline-flex;
				align-items: center;
				gap: 6px;
				padding: 4px 8px;
				font-size: 11px;
				font-weight: 600;
				color: #a1a1aa;
			}
			.led {
				width: 6px;
				height: 6px;
				border-radius: 999px;
				background: #34d399;
				box-shadow: 0 0 8px rgba(52, 211, 153, 0.7);
			}
			.hud-btn {
				border: 1px solid #27272a;
				background: #18181b;
				color: #f4f4f5;
				font-size: 11px;
				font-weight: 700;
				padding: 6px 10px;
				border-radius: 7px;
				cursor: pointer;
				display: inline-flex;
				align-items: center;
				gap: 6px;
				transition: border-color 0.15s, background 0.15s;
			}
			.hud-btn:hover {
				border-color: #3f3f46;
				background: #27272a;
			}
			.hud-btn-pin {
				background: #fbbf24;
				border-color: #fbbf24;
				color: #09090b;
			}
			.hud-btn-pin:hover {
				background: #fcd34d;
				border-color: #fcd34d;
			}
			.kbd {
				font-size: 10px;
				padding: 1px 4px;
				border-radius: 4px;
				background: rgba(9, 9, 11, 0.2);
				border: 1px solid rgba(9, 9, 11, 0.25);
			}
			.backdrop {
				position: fixed;
				inset: 0;
				background: rgba(9, 9, 11, 0.8);
				backdrop-filter: blur(6px);
				display: none;
				align-items: center;
				justify-content: center;
				padding: 16px;
			}
			.card {
				width: 100%;
				max-width: 440px;
				background: #09090b;
				border: 1px solid #27272a;
				border-radius: 14px;
				padding: 20px;
				color: #f4f4f5;
				box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75);
			}
			.card-header {
				display: flex;
				align-items: center;
				justify-content: space-between;
				margin-bottom: 12px;
			}
			.card-title {
				margin: 0;
				font-size: 14px;
				font-weight: 800;
				letter-spacing: -0.01em;
			}
			.meta-strip {
				display: flex;
				flex-wrap: wrap;
				gap: 8px;
				margin-bottom: 12px;
				font-size: 11px;
				color: #a1a1aa;
				background: #18181b;
				border: 1px solid #27272a;
				padding: 6px 10px;
				border-radius: 8px;
			}
			.preview-box {
				position: relative;
				border: 1px solid #27272a;
				border-radius: 10px;
				background: #18181b;
				overflow: hidden;
				margin-bottom: 12px;
				min-height: 88px;
				display: flex;
				align-items: center;
				justify-content: center;
			}
			.preview-img {
				display: block;
				width: 100%;
				max-height: 200px;
				object-fit: contain;
				background: #000;
			}
			.retake-btn {
				position: absolute;
				top: 8px;
				right: 8px;
				background: rgba(9, 9, 11, 0.85);
				border: 1px solid #3f3f46;
				color: #e4e4e7;
				font-size: 10px;
				font-weight: 700;
				padding: 4px 8px;
				border-radius: 6px;
				cursor: pointer;
			}
			.cat-grid {
				display: grid;
				grid-template-columns: repeat(4, 1fr);
				gap: 6px;
				margin-bottom: 12px;
			}
			.cat-btn {
				background: #18181b;
				border: 1px solid #27272a;
				color: #d4d4d8;
				padding: 8px 4px;
				border-radius: 8px;
				font-size: 11px;
				font-weight: 700;
				cursor: pointer;
				text-align: center;
			}
			.cat-btn.selected {
				border-color: #fbbf24;
				background: rgba(251, 191, 36, 0.14);
				color: #fde68a;
			}
			.verdict-grid {
				display: grid;
				grid-template-columns: repeat(3, 1fr);
				gap: 8px;
				margin-bottom: 14px;
			}
			.verdict-btn {
				background: #18181b;
				border: 1px solid #27272a;
				color: #e4e4e7;
				padding: 12px 8px;
				border-radius: 10px;
				font-size: 12px;
				font-weight: 700;
				cursor: pointer;
				display: flex;
				flex-direction: column;
				align-items: center;
				gap: 4px;
			}
			.verdict-btn.selected {
				border-color: #34d399;
				background: rgba(52, 211, 153, 0.12);
				color: #6ee7b7;
			}
			.textarea {
				width: 100%;
				background: #18181b;
				border: 1px solid #27272a;
				border-radius: 9px;
				padding: 10px;
				color: #f4f4f5;
				font-size: 12px;
				min-height: 74px;
				resize: vertical;
				margin-bottom: 14px;
				outline: none;
			}
			.textarea:focus {
				border-color: #fbbf24;
			}
			.actions {
				display: flex;
				justify-content: flex-end;
				gap: 8px;
			}
			.btn-ghost {
				background: transparent;
				border: 1px solid #27272a;
				color: #a1a1aa;
				padding: 8px 14px;
				border-radius: 8px;
				font-size: 12px;
				font-weight: 600;
				cursor: pointer;
			}
			.btn-primary {
				background: #fbbf24;
				border: none;
				color: #09090b;
				padding: 8px 16px;
				border-radius: 8px;
				font-size: 12px;
				font-weight: 800;
				cursor: pointer;
			}
			.btn-primary:disabled {
				opacity: 0.45;
				cursor: not-allowed;
			}
			.toast {
				position: fixed;
				bottom: 60px;
				right: 14px;
				background: #09090b;
				border: 1px solid #34d399;
				color: #6ee7b7;
				font-size: 11px;
				font-weight: 700;
				padding: 7px 12px;
				border-radius: 8px;
				display: none;
			}
		`;

		const root = document.createElement('div');
		root.innerHTML = `
			<div id="isitfun-toast" class="toast mono">Pin captured</div>

			<div class="hud-bar">
				<span class="fps-readout mono"><span class="led"></span><span id="hud-fps">60 FPS</span></span>
				<button id="btn-open-pin" type="button" class="hud-btn hud-btn-pin">
					<span>Pin Moment</span>
					<span class="kbd mono">F8</span>
				</button>
				<button id="btn-open-verdict" type="button" class="hud-btn">Verdict</button>
			</div>

			<!-- Pin Modal -->
			<div id="pin-modal" class="backdrop">
				<div class="card">
					<div class="card-header">
						<h3 class="card-title">Pin Playtest Moment</h3>
						<span id="pin-build-tag" class="mono" style="font-size: 11px; color: #71717a;"></span>
					</div>
					<div id="pin-meta-strip" class="meta-strip mono"></div>
					<div class="preview-box">
						<img id="pin-preview-img" class="preview-img" alt="Captured frame" style="display: none;" />
						<span id="pin-no-preview" style="font-size: 11px; color: #71717a; padding: 14px; text-align: center;">No active canvas detected — telemetry &amp; note will still attach.</span>
						<button id="pin-retake" type="button" class="retake-btn mono">Retake</button>
					</div>
					<div class="cat-grid">
						<button type="button" class="cat-btn selected" data-cat="bug">Bug</button>
						<button type="button" class="cat-btn" data-cat="confusing">Confusing</button>
						<button type="button" class="cat-btn" data-cat="fun">Fun</button>
						<button type="button" class="cat-btn" data-cat="idea">Idea</button>
					</div>
					<textarea id="pin-note" class="textarea" placeholder="What broke, felt confusing, or felt great here? (Ctrl+Enter to send)"></textarea>
					<div class="actions">
						<button id="pin-cancel" type="button" class="btn-ghost">Cancel</button>
						<button id="pin-submit" type="button" class="btn-primary">Save Pin</button>
					</div>
				</div>
			</div>

			<!-- Verdict Modal (unbiased: no default selection) -->
			<div id="verdict-modal" class="backdrop">
				<div class="card">
					<div class="card-header">
						<h3 class="card-title">Playtest Verdict</h3>
						<span class="mono" style="font-size: 11px; color: #71717a;">${buildVersion || 'live'}</span>
					</div>
					<p style="margin: 0 0 14px 0; font-size: 12px; color: #a1a1aa;">Honest gut check for the developer: how did this build feel?</p>
					<div class="verdict-grid">
						<button type="button" class="verdict-btn" data-verdict="fun">
							<span style="font-size: 18px;">⚡</span>
							<span>Fun</span>
						</button>
						<button type="button" class="verdict-btn" data-verdict="neutral">
							<span style="font-size: 18px;">😐</span>
							<span>Okay</span>
						</button>
						<button type="button" class="verdict-btn" data-verdict="unfun">
							<span style="font-size: 18px;">💀</span>
							<span>Not Fun</span>
						</button>
					</div>
					<textarea id="verdict-comment" class="textarea" placeholder="What worked or made you bounce? (Optional)"></textarea>
					<div class="actions">
						<button id="verdict-cancel" type="button" class="btn-ghost">Close</button>
						<button id="verdict-submit" type="button" class="btn-primary" disabled>Send Verdict</button>
					</div>
				</div>
			</div>
		`;

		shadow.appendChild(style);
		shadow.appendChild(root);
		document.body.appendChild(host);

		hudFpsEl = shadow.getElementById('hud-fps');
		const toastEl = shadow.getElementById('isitfun-toast');
		const pinModal = shadow.getElementById('pin-modal');
		const verdictModal = shadow.getElementById('verdict-modal');
		const openPinBtn = shadow.getElementById('btn-open-pin');
		const openVerdictBtn = shadow.getElementById('btn-open-verdict');

		const pinBuildTag = shadow.getElementById('pin-build-tag');
		const pinMetaStrip = shadow.getElementById('pin-meta-strip');
		const pinPreviewImg = shadow.getElementById('pin-preview-img');
		const pinNoPreview = shadow.getElementById('pin-no-preview');
		const pinRetakeBtn = shadow.getElementById('pin-retake');
		const pinNoteInput = shadow.getElementById('pin-note');
		const pinCancelBtn = shadow.getElementById('pin-cancel');
		const pinSubmitBtn = shadow.getElementById('pin-submit');
		const catBtns = shadow.querySelectorAll('.cat-btn');

		const verdictBtns = shadow.querySelectorAll('.verdict-btn');
		const verdictComment = shadow.getElementById('verdict-comment');
		const verdictCancelBtn = shadow.getElementById('verdict-cancel');
		const verdictSubmitBtn = shadow.getElementById('verdict-submit');

		let selectedCat = 'bug';
		let capturedFrame = null;
		let capturedElapsedSec = 0;
		let capturedFps = 60;
		let selectedVerdict = null;

		function showToast(msg) {
			toastEl.textContent = msg;
			toastEl.style.display = 'block';
			setTimeout(() => {
				toastEl.style.display = 'none';
			}, 2600);
		}

		function closeModals() {
			pinModal.style.display = 'none';
			verdictModal.style.display = 'none';
		}

		async function openPinModal() {
			verdictModal.style.display = 'none';
			capturedElapsedSec = Math.max(0, Math.floor((Date.now() - sessionStartedAt) / 1000));
			capturedFps = currentFps;
			capturedFrame = await captureCanvasFrame();

			pinBuildTag.textContent = buildVersion || 'live';
			pinMetaStrip.textContent = `${formatElapsed(capturedElapsedSec)}  ·  ${capturedFps} FPS  ·  ${recentLogs.length} err/warn`;

			if (capturedFrame && capturedFrame.previewUrl) {
				pinPreviewImg.src = capturedFrame.previewUrl;
				pinPreviewImg.style.display = 'block';
				pinNoPreview.style.display = 'none';
			} else {
				pinPreviewImg.style.display = 'none';
				pinNoPreview.style.display = 'block';
			}

			pinModal.style.display = 'flex';
			setTimeout(() => pinNoteInput?.focus(), 30);
		}

		openPinBtn.addEventListener('click', () => {
			void openPinModal();
		});

		pinRetakeBtn.addEventListener('click', async () => {
			pinModal.style.display = 'none';
			await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
			await openPinModal();
		});

		pinCancelBtn.addEventListener('click', closeModals);

		catBtns.forEach((btn) => {
			btn.addEventListener('click', () => {
				catBtns.forEach((b) => b.classList.remove('selected'));
				btn.classList.add('selected');
				selectedCat = btn.getAttribute('data-cat') || 'bug';
			});
		});

		async function submitPin() {
			pinSubmitBtn.disabled = true;
			pinSubmitBtn.textContent = 'Saving...';

			const note = pinNoteInput.value.trim();
			const metadata = {
				projectId,
				sessionId,
				sessionToken: sessionToken || undefined,
				gameBuildId: gameBuildId && gameBuildId !== 'demo-v1' ? gameBuildId : null,
				category: selectedCat,
				elapsedSec: capturedElapsedSec,
				fps: capturedFps,
				note: note || null,
				recentLogs: recentLogs.slice(-10),
				browserInfo: navigator.userAgent,
				gpuRenderer: deviceSpecs.gpuRenderer
			};

			const formData = new FormData();
			formData.append('metadata', JSON.stringify(metadata));
			if (capturedFrame && capturedFrame.blob) {
				formData.append('screenshot', capturedFrame.blob, 'pin.webp');
			}

			try {
				await fetch('/v1/telemetry/pin', {
					method: 'POST',
					body: formData
				});

				notifyParent('isitfun:pin', {
					pin: {
						category: selectedCat,
						elapsedSec: capturedElapsedSec,
						fps: capturedFps,
						note,
						buildVersion: buildVersion || 'v1.0.0',
						recentLogsCount: recentLogs.length,
						previewUrl: capturedFrame ? capturedFrame.previewUrl : null
					}
				});

				pinNoteInput.value = '';
				closeModals();
				showToast('Moment pinned');
			} catch {
				showToast('Failed to send pin');
			} finally {
				pinSubmitBtn.disabled = false;
				pinSubmitBtn.textContent = 'Save Pin';
			}
		}

		pinSubmitBtn.addEventListener('click', () => {
			void submitPin();
		});

		pinNoteInput.addEventListener('keydown', (e) => {
			if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
				e.preventDefault();
				void submitPin();
			}
		});

		// Verdict flow
		openVerdictBtn.addEventListener('click', () => {
			pinModal.style.display = 'none';
			verdictModal.style.display = 'flex';
		});

		verdictCancelBtn.addEventListener('click', closeModals);

		verdictBtns.forEach((btn) => {
			btn.addEventListener('click', () => {
				verdictBtns.forEach((b) => b.classList.remove('selected'));
				btn.classList.add('selected');
				selectedVerdict = btn.getAttribute('data-verdict');
				verdictSubmitBtn.disabled = !selectedVerdict;
			});
		});

		verdictSubmitBtn.addEventListener('click', () => {
			if (!selectedVerdict) return;
			const comment = verdictComment ? verdictComment.value.trim() : '';
			userFeedback = { sentiment: selectedVerdict, comment };

			queueTelemetry('feedback', { sentiment: selectedVerdict, comment });
			flushTelemetry(false);

			notifyParent('isitfun:verdict', {
				verdict: { sentiment: selectedVerdict, comment }
			});

			closeModals();
			showToast('Verdict sent — thank you');
		});

		// Global hotkey: F8 or Alt+P
		window.addEventListener('keydown', (e) => {
			const tag = e.target && e.target.tagName;
			const isTyping =
				tag === 'INPUT' ||
				tag === 'TEXTAREA' ||
				tag === 'SELECT' ||
				Boolean(e.target && e.target.isContentEditable);

			if (e.key === 'Escape') {
				closeModals();
				return;
			}
			if (isTyping) return;

			if (e.key === 'F8' || (e.altKey && e.code === 'KeyP')) {
				e.preventDefault();
				if (pinModal.style.display === 'flex') {
					closeModals();
				} else {
					void openPinModal();
				}
			}
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', injectDevKitHud);
	} else {
		injectDevKitHud();
	}

	setInterval(() => {
		if (document.visibilityState === 'visible') {
			queueTelemetry('heartbeat', {});
		}
	}, 20000);

	window.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'hidden') {
			flushTelemetry(false);
		}
	});
	window.addEventListener('pagehide', () => flushTelemetry(true));
	window.addEventListener('beforeunload', () => flushTelemetry(true));
})();
