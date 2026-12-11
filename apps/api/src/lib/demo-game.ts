export function getDemoPingPongHtml(_projectId = 'demo'): string {
	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8" />
	<meta name="viewport" content="width=device-width, initial-scale=1.0" />
	<title>IsItFun — Ping Pong Playtest Sandbox</title>
	<style>
		* { box-sizing: border-box; margin: 0; padding: 0; }
		html, body {
			height: 100%;
			background: #09090b;
			color: #f4f4f5;
			font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
			overflow: hidden;
		}
		.mono {
			font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
		}
		.shell {
			display: flex;
			flex-direction: column;
			height: 100%;
			width: 100%;
		}
		.topbar {
			height: 40px;
			flex-shrink: 0;
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 12px;
			padding: 0 14px;
			border-bottom: 1px solid #27272a;
			background: #09090b;
		}
		.meta-group {
			display: flex;
			align-items: center;
			gap: 10px;
			min-width: 0;
		}
		.build-label {
			font-size: 11px;
			font-weight: 600;
			color: #a1a1aa;
			white-space: nowrap;
		}
		.score-pill {
			font-size: 11px;
			font-weight: 700;
			color: #f4f4f5;
			background: #18181b;
			border: 1px solid #27272a;
			border-radius: 6px;
			padding: 3px 8px;
			white-space: nowrap;
		}
		.controls {
			display: flex;
			align-items: center;
			gap: 6px;
			flex-shrink: 0;
		}
		.btn {
			border: 1px solid #27272a;
			background: #18181b;
			color: #d4d4d8;
			font-size: 11px;
			font-weight: 600;
			padding: 4px 9px;
			border-radius: 6px;
			cursor: pointer;
			transition: border-color 0.15s, background 0.15s, color 0.15s;
			white-space: nowrap;
		}
		.btn:hover {
			border-color: #3f3f46;
			background: #27272a;
			color: #f4f4f5;
		}
		.btn-err {
			border-color: rgba(244, 63, 94, 0.35);
			background: rgba(244, 63, 94, 0.08);
			color: #fda4af;
		}
		.btn-err:hover {
			border-color: rgba(244, 63, 94, 0.6);
			background: rgba(244, 63, 94, 0.16);
			color: #ffe4e6;
		}
		.stage {
			position: relative;
			flex: 1;
			min-height: 0;
			display: flex;
			align-items: center;
			justify-content: center;
			padding: 12px 14px 56px 14px;
		}
		canvas {
			width: 100%;
			max-width: 680px;
			max-height: 350px;
			aspect-ratio: 16 / 9;
			display: block;
			background: #111113;
			border: 1px solid #27272a;
			border-radius: 8px;
			touch-action: none;
		}
		.overlay {
			position: absolute;
			inset: 0;
			display: flex;
			align-items: center;
			justify-content: center;
			padding: 16px 16px 56px 16px;
			background: rgba(9, 9, 11, 0.72);
			backdrop-filter: blur(4px);
		}
		.overlay.hidden {
			display: none;
		}
		.overlay-card {
			width: 100%;
			max-width: 320px;
			background: #09090b;
			border: 1px solid #27272a;
			border-radius: 10px;
			padding: 20px;
			text-align: center;
			box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7);
		}
		.overlay-title {
			font-size: 14px;
			font-weight: 700;
			color: #f4f4f5;
		}
		.overlay-sub {
			margin-top: 6px;
			font-size: 12px;
			color: #a1a1aa;
			line-height: 1.5;
		}
		.btn-primary {
			margin-top: 14px;
			display: inline-flex;
			align-items: center;
			justify-content: center;
			background: #fbbf24;
			border: 1px solid #fbbf24;
			color: #09090b;
			font-size: 12px;
			font-weight: 700;
			padding: 8px 16px;
			border-radius: 7px;
			cursor: pointer;
			transition: background 0.15s;
		}
		.btn-primary:hover {
			background: #fcd34d;
		}
	</style>
</head>
<body>
	<div class="shell">
		<div class="topbar">
			<div class="meta-group">
				<span class="build-label mono">Ping Pong · v1.0.0</span>
				<span id="score-readout" class="score-pill mono">YOU 0 — 0 AI</span>
			</div>
			<div class="controls">
				<button id="btn-sim-error" type="button" class="btn btn-err mono">Simulate Error</button>
				<button id="btn-reset" type="button" class="btn mono">Reset</button>
			</div>
		</div>

		<div class="stage">
			<canvas id="gameCanvas" width="640" height="360"></canvas>

			<div id="state-overlay" class="overlay">
				<div class="overlay-card">
					<h1 id="overlay-title" class="overlay-title">Interactive Demo Build</h1>
					<p id="overlay-sub" class="overlay-sub">Pointer or W / S to move paddle.</p>
					<button id="btn-start" type="button" class="btn-primary">Start Demo</button>
				</div>
			</div>
		</div>
	</div>

	<script>
		(function () {
			const canvas = document.getElementById('gameCanvas');
			const ctx = canvas.getContext('2d');
			const scoreReadout = document.getElementById('score-readout');
			const stateOverlay = document.getElementById('state-overlay');
			const overlayTitle = document.getElementById('overlay-title');
			const overlaySub = document.getElementById('overlay-sub');
			const btnStart = document.getElementById('btn-start');
			const btnReset = document.getElementById('btn-reset');
			const btnSimError = document.getElementById('btn-sim-error');

			let audioCtx = null;
			function playBeep(freq = 440, duration = 0.06, type = 'sine') {
				try {
					if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
					if (audioCtx.state === 'suspended') audioCtx.resume();
					const osc = audioCtx.createOscillator();
					const gain = audioCtx.createGain();
					osc.type = type;
					osc.frequency.value = freq;
					gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
					gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
					osc.connect(gain);
					gain.connect(audioCtx.destination);
					osc.start();
					osc.stop(audioCtx.currentTime + duration);
				} catch {
					// Ignore audio errors
				}
			}

			const paddleWidth = 10;
			const paddleHeight = 72;
			const ballRadius = 7;
			const paddleSpeed = 5.5;

			let playerY = (canvas.height - paddleHeight) / 2;
			let aiY = (canvas.height - paddleHeight) / 2;
			let playerSpeed = 0;

			let ballX = canvas.width / 2;
			let ballY = canvas.height / 2;
			let ballSpeedX = 4.6;
			let ballSpeedY = 2.6;
			let rallyCount = 0;

			let playerScore = 0;
			let aiScore = 0;
			let frameTick = 0;

			let isRunning = false;
			let isGameOver = false;
			let gameStartTime = null;
			let hasEmittedInactivity = false;

			function syncScoreReadout() {
				if (scoreReadout) {
					scoreReadout.textContent = 'YOU ' + playerScore + ' — ' + aiScore + ' AI';
				}
			}

			function resetBall(direction = 1) {
				ballX = canvas.width / 2;
				ballY = canvas.height / 2;
				ballSpeedX = 4.6 * direction;
				ballSpeedY = (Math.random() - 0.5) * 5;
				rallyCount = 0;
			}

			function resetMatch(autoStart = false) {
				playerScore = 0;
				aiScore = 0;
				playerY = (canvas.height - paddleHeight) / 2;
				aiY = (canvas.height - paddleHeight) / 2;
				playerSpeed = 0;
				hasEmittedInactivity = false;
				isGameOver = false;
				resetBall(1);
				syncScoreReadout();

				if (autoStart) {
					isRunning = true;
					gameStartTime = Date.now();
					stateOverlay.classList.add('hidden');
				} else {
					isRunning = false;
					gameStartTime = null;
					overlayTitle.textContent = 'Interactive Demo Build';
					overlaySub.textContent = 'Pointer or W / S to move paddle.';
					btnStart.textContent = 'Start Demo';
					stateOverlay.classList.remove('hidden');
				}
			}

			function finishMatch(winner) {
				isRunning = false;
				isGameOver = true;
				const playDurationSec = gameStartTime
					? Math.round((Date.now() - gameStartTime) / 1000)
					: 0;

				if (window.IsItFun && window.IsItFun.log) {
					window.IsItFun.log('game_over', {
						winner,
						finalScore: playerScore + '-' + aiScore,
						playDurationSec
					});
				}

				overlayTitle.textContent = 'Match Complete';
				overlaySub.textContent =
					(winner === 'player' ? 'You won ' : 'AI won ') + playerScore + ' — ' + aiScore + '.';
				btnStart.textContent = 'Play Again';
				stateOverlay.classList.remove('hidden');
			}

			btnStart.addEventListener('click', () => {
				resetMatch(true);
			});

			btnReset.addEventListener('click', () => {
				resetMatch(false);
			});

			btnSimError.addEventListener('click', () => {
				console.error('PhysicsSolver: velocity clamp exceeded at frame ' + frameTick);
			});

			window.addEventListener('keydown', (e) => {
				if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') playerSpeed = -paddleSpeed;
				if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') playerSpeed = paddleSpeed;
			});

			window.addEventListener('keyup', (e) => {
				if (['w', 'W', 'ArrowUp', 's', 'S', 'ArrowDown'].includes(e.key)) playerSpeed = 0;
			});

			canvas.addEventListener('pointermove', (e) => {
				if (!isRunning) return;
				const rect = canvas.getBoundingClientRect();
				if (!rect.height) return;
				const canvasY = ((e.clientY - rect.top) / rect.height) * canvas.height;
				playerY = Math.max(0, Math.min(canvas.height - paddleHeight, canvasY - paddleHeight / 2));
			});

			function update() {
				if (!isRunning || isGameOver) return;
				frameTick++;

				if (
					gameStartTime &&
					!hasEmittedInactivity &&
					Date.now() - gameStartTime > 45000 &&
					playerScore === 0
				) {
					hasEmittedInactivity = true;
					if (window.IsItFun && window.IsItFun.log) {
						window.IsItFun.log('inactivity_warning', {
							timeElapsedSec: Math.round((Date.now() - gameStartTime) / 1000),
							playerScore,
							aiScore
						});
					}
				}

				playerY += playerSpeed;
				playerY = Math.max(0, Math.min(canvas.height - paddleHeight, playerY));

				const aiTarget = ballY - paddleHeight / 2;
				aiY += (aiTarget - aiY) * 0.075;
				aiY = Math.max(0, Math.min(canvas.height - paddleHeight, aiY));

				ballX += ballSpeedX;
				ballY += ballSpeedY;

				if (ballY - ballRadius <= 0) {
					ballY = ballRadius;
					ballSpeedY = Math.abs(ballSpeedY);
					playBeep(320, 0.04, 'square');
				} else if (ballY + ballRadius >= canvas.height) {
					ballY = canvas.height - ballRadius;
					ballSpeedY = -Math.abs(ballSpeedY);
					playBeep(320, 0.04, 'square');
				}

				if (
					ballSpeedX < 0 &&
					ballX - ballRadius <= 18 + paddleWidth &&
					ballX - ballRadius >= 12 &&
					ballY >= playerY - 4 &&
					ballY <= playerY + paddleHeight + 4
				) {
					ballSpeedX = Math.min(9.5, Math.abs(ballSpeedX) * 1.05);
					const hitOffset = (ballY - (playerY + paddleHeight / 2)) / (paddleHeight / 2);
					ballSpeedY = hitOffset * 5.2;
					rallyCount++;
					playBeep(520, 0.06, 'sine');

					if (window.IsItFun && window.IsItFun.track) {
						window.IsItFun.track('paddle_hit', {
							rallyCount,
							speed: Math.round(Math.abs(ballSpeedX)),
							paddle: 'player'
						});
					}
					if (rallyCount === 5 && window.IsItFun && window.IsItFun.log) {
						window.IsItFun.log('epic_rally', { rallyCount });
					}
				}

				if (
					ballSpeedX > 0 &&
					ballX + ballRadius >= canvas.width - 18 - paddleWidth &&
					ballX + ballRadius <= canvas.width - 12 &&
					ballY >= aiY - 4 &&
					ballY <= aiY + paddleHeight + 4
				) {
					ballSpeedX = -Math.min(9.5, Math.abs(ballSpeedX) * 1.05);
					const hitOffset = (ballY - (aiY + paddleHeight / 2)) / (paddleHeight / 2);
					ballSpeedY = hitOffset * 5.2;
					rallyCount++;
					playBeep(460, 0.06, 'sine');
				}

				if (ballX < 0) {
					aiScore++;
					syncScoreReadout();
					playBeep(210, 0.14, 'sawtooth');
					if (window.IsItFun && window.IsItFun.track) {
						window.IsItFun.track('opponent_score', { scorer: 'ai', playerScore, aiScore });
					}
					if (aiScore >= 5) {
						finishMatch('ai');
					} else {
						resetBall(1);
					}
				} else if (ballX > canvas.width) {
					playerScore++;
					syncScoreReadout();
					playBeep(720, 0.16, 'triangle');
					if (window.IsItFun && window.IsItFun.track) {
						window.IsItFun.track('point_scored', { scorer: 'player', playerScore, aiScore });
					}
					if (playerScore >= 5) {
						finishMatch('player');
					} else {
						resetBall(-1);
					}
				}
			}

			function draw() {
				ctx.fillStyle = '#111113';
				ctx.fillRect(0, 0, canvas.width, canvas.height);

				ctx.setLineDash([6, 8]);
				ctx.strokeStyle = '#27272a';
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.moveTo(canvas.width / 2, 12);
				ctx.lineTo(canvas.width / 2, canvas.height - 12);
				ctx.stroke();
				ctx.setLineDash([]);

				ctx.fillStyle = '#3f3f46';
				ctx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
				ctx.textAlign = 'center';
				ctx.fillText(String(playerScore), canvas.width / 2 - 48, 44);
				ctx.fillText(String(aiScore), canvas.width / 2 + 48, 44);

				// Player paddle (amber accent)
				ctx.fillStyle = '#fbbf24';
				ctx.fillRect(18, playerY, paddleWidth, paddleHeight);

				// AI paddle (muted zinc)
				ctx.fillStyle = '#a1a1aa';
				ctx.fillRect(canvas.width - 18 - paddleWidth, aiY, paddleWidth, paddleHeight);

				// Ball
				ctx.fillStyle = '#fafafa';
				ctx.beginPath();
				ctx.arc(ballX, ballY, ballRadius, 0, Math.PI * 2);
				ctx.fill();
			}

			function gameLoop() {
				update();
				draw();
				requestAnimationFrame(gameLoop);
			}

			syncScoreReadout();
			draw();
			requestAnimationFrame(gameLoop);
		})();
	</script>
</body>
</html>`;
}
