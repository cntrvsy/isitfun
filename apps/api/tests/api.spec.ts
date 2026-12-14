import { describe, it, expect, vi } from 'vitest';
import { signSession } from '@isitfun/shared';
import app from '../src/index';
import { injectPlayOverlay } from '../src/routes/games/play';

vi.mock('../src/lib/auth', () => ({
	getAuth: () => ({
		api: {
			getSession: async ({ headers }: { headers: Headers }) => {
				const uid = headers.get('x-test-user-id');
				if (!uid) return null;
				return {
					user: {
						id: uid,
						email: `${uid}@test.local`,
						name: 'Test Dev',
						role: 'game_developer'
					},
					session: { id: `sess_${uid}`, userId: uid }
				};
			}
		}
	})
}));

describe('IsItFun Hono API Service', () => {
	function createMockEnv(projectRows: Array<Record<string, unknown>> = [{ id: 'proj_1' }]) {
		const insertedValues: unknown[] = [];
		const sqlLog: string[] = [];
		const r2Put = vi.fn(async () => {});

		const env = {
			BETTER_AUTH_SECRET: 'test-better-auth-secret-1234567890',
			BETTER_AUTH_URL: 'https://isitfun.frstudios.co.ke',
			DB: {
				prepare: vi.fn((query: string) => {
					sqlLog.push(query);
					return {
						bind: vi.fn(() => ({
							run: vi.fn(async () => {
								insertedValues.push(query);
								return { success: true };
							}),
							all: vi.fn(async () => ({ results: [] })),
							first: vi.fn(async () => projectRows[0] ?? null),
							raw: vi.fn(async () => projectRows.map((r) => Object.values(r)))
						}))
					};
				})
			},
			GAMES_BUCKET: {
				get: vi.fn(async () => null),
				put: r2Put
			},
			TELEMETRY_BUFFER: {
				idFromName: vi.fn(() => ({
					toString: () => 'mock-do-id'
				})),
				get: vi.fn(() => ({
					fetch: vi.fn(async () => new Response(JSON.stringify({ status: 'buffered' })))
				}))
			}
		};

		return { env, insertedValues, sqlLog, r2Put };
	}

	it('GET /v1/health returns ok status and timestamp', async () => {
		const { env } = createMockEnv();
		const req = new Request('http://localhost/v1/health');
		const res = await app.request(req, {}, env as any);

		expect(res.status).toBe(200);
		const data = (await res.json()) as { status: string; timestamp: number };
		expect(data.status).toBe('ok');
		expect(data.timestamp).toBeDefined();
	});

	it('GET /play/demo serves interactive ping pong demo game with COOP/COEP headers and WebGL patch', async () => {
		const { env } = createMockEnv();
		const req = new Request('http://localhost/play/demo');
		const res = await app.request(req, {}, env as any);

		expect(res.status).toBe(200);
		expect(res.headers.get('Content-Type')).toContain('text/html');
		expect(res.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
		expect(res.headers.get('Cross-Origin-Embedder-Policy')).toBe('require-corp');

		const html = await res.text();
		expect(html).toContain('Ping Pong');
		expect(html).toContain('<canvas id="gameCanvas"');
		expect(html).toContain('preserveDrawingBuffer:true');
	});

	it('POST /v1/telemetry validates telemetry payloads with Valibot schema and requires valid signed sessionToken', async () => {
		const { env } = createMockEnv();
		const invalidReq = new Request('http://localhost/v1/telemetry', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({})
		});
		const invalidRes = await app.request(invalidReq, {}, env as any);
		expect(invalidRes.status).toBe(400);

		const unauthPayload = {
			projectId: 'proj_demo',
			sessionId: 'sess_123',
			logs: [{ event: 'start', data: {}, timestamp: Date.now() }],
			deviceHash: 'hash_abc123'
		};
		const unauthReq = new Request('http://localhost/v1/telemetry', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(unauthPayload)
		});
		const unauthRes = await app.request(unauthReq, {}, env as any);
		expect(unauthRes.status).toBe(401);

		const sessionToken = await signSession('proj_demo', env.BETTER_AUTH_SECRET);
		const validPayload = {
			projectId: 'proj_demo',
			sessionId: 'sess_123',
			sessionToken,
			logs: [{ event: 'start', data: {}, timestamp: Date.now() }],
			deviceHash: 'hash_abc123'
		};
		const validReq = new Request('http://localhost/v1/telemetry', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(validPayload)
		});
		const validRes = await app.request(validReq, {}, env as any);
		expect(validRes.status).toBe(200);
		expect(env.TELEMETRY_BUFFER.idFromName).toHaveBeenCalledWith('sess_123');
	});

	it('POST /v1/telemetry short-circuits projectId="demo" before invoking Durable Objects', async () => {
		const { env } = createMockEnv();
		const demoToken = await signSession('demo', env.BETTER_AUTH_SECRET);
		const demoReq = new Request('http://localhost/v1/telemetry', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				projectId: 'demo',
				sessionId: 'sess_demo_1',
				sessionToken: demoToken,
				logs: [{ event: 'heartbeat', data: {}, timestamp: Date.now() }],
				deviceHash: 'hash_demo'
			})
		});
		const res = await app.request(demoReq, {}, env as any);
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ status: 'demo_ignored' });
		expect(env.TELEMETRY_BUFFER.idFromName).not.toHaveBeenCalled();
	});

	it('POST /v1/telemetry/pin validates metadata, enforces sessionToken, echoes demo, and stores screenshot + pin', async () => {
		const { env, r2Put } = createMockEnv([{ id: 'proj_1' }]);

		// Missing token fails with 401
		const noAuthFd = new FormData();
		noAuthFd.append(
			'metadata',
			JSON.stringify({
				projectId: 'proj_1',
				sessionId: 'sess_1',
				category: 'bug',
				elapsedSec: 12
			})
		);
		const unauthRes = await app.request(
			new Request('http://localhost/v1/telemetry/pin', { method: 'POST', body: noAuthFd }),
			{},
			env as any
		);
		expect(unauthRes.status).toBe(401);

		// Demo pin returns ephemeral 200 without writing R2
		const demoToken = await signSession('demo', env.BETTER_AUTH_SECRET);
		const demoFd = new FormData();
		demoFd.append(
			'metadata',
			JSON.stringify({
				projectId: 'demo',
				sessionId: 'sess_demo',
				sessionToken: demoToken,
				category: 'fun',
				elapsedSec: 8,
				fps: 60,
				note: 'Clean bounce'
			})
		);
		const demoRes = await app.request(
			new Request('http://localhost/v1/telemetry/pin', { method: 'POST', body: demoFd }),
			{},
			env as any
		);
		expect(demoRes.status).toBe(200);
		expect(r2Put).not.toHaveBeenCalled();

		// Real project pin with WebP screenshot uploads to R2 and inserts row
		const projToken = await signSession('proj_1', env.BETTER_AUTH_SECRET);
		const realFd = new FormData();
		realFd.append(
			'metadata',
			JSON.stringify({
				projectId: 'proj_1',
				sessionId: 'sess_real',
				sessionToken: projToken,
				gameBuildId: 'build_1',
				category: 'confusing',
				elapsedSec: 42,
				fps: 55,
				note: 'Door lock is unclear',
				recentLogs: [{ event: 'console.warn', data: { message: 'missing cue' }, timestamp: 1 }]
			})
		);
		realFd.append('screenshot', new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/webp' }), 'pin.webp');

		const realRes = await app.request(
			new Request('http://localhost/v1/telemetry/pin', { method: 'POST', body: realFd }),
			{},
			env as any
		);
		expect(realRes.status).toBe(201);
		expect(r2Put).toHaveBeenCalledTimes(1);
		const putArgs = r2Put.mock.calls[0] as unknown[];
		expect(String(putArgs[0])).toMatch(/^games\/proj_1\/pins\/.+\.webp$/);
	});

	it('POST /v1/projects/:id/verify-key rejects requests with missing password', async () => {
		const { env } = createMockEnv();
		const req = new Request('http://localhost/v1/projects/demo/verify-key', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({})
		});

		const res = await app.request(req, {}, env as any);
		expect(res.status).toBe(400);
		const data = (await res.json()) as { valid: boolean; reason: string };
		expect(data.valid).toBe(false);
		expect(data.reason).toBe('missing_password');
	});

	it('POST /v1/projects with accessMode="public" creates a project with defaultKey: null and requireKey: false', async () => {
		const { env, sqlLog } = createMockEnv([{ id: 'proj_pub', userId: 'user_1', name: 'Public Proto', createdAt: new Date() }]);

		const createReq = new Request('http://localhost/v1/projects', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-test-user-id': 'user_1'
			},
			body: JSON.stringify({ name: 'Public Proto', accessMode: 'public' })
		});
		const createRes = await app.request(createReq, {}, env as any);
		expect(createRes.status).toBe(201);
		const created = (await createRes.json()) as {
			success: boolean;
			projectId: string;
			defaultKey: string | null;
		};
		expect(created.success).toBe(true);
		expect(created.defaultKey).toBeNull();
		expect(sqlLog.some((q) => q.includes('insert into "projects"'))).toBe(true);
		expect(sqlLog.some((q) => q.includes('project_access_keys'))).toBe(false);

		const getReq = new Request('http://localhost/v1/projects/proj_pub', {
			method: 'GET',
			headers: { 'x-test-user-id': 'user_1' }
		});
		const getRes = await app.request(getReq, {}, env as any);
		expect(getRes.status).toBe(200);
		const detail = (await getRes.json()) as { requireKey: boolean; defaultKey: string | null };
		expect(detail.requireKey).toBe(false);
		expect(detail.defaultKey).toBeNull();
	});

	it('Guarded endpoints return 401 Unauthorized for unauthenticated requests', async () => {
		const { env } = createMockEnv();
		const endpoints = [
			{ path: '/v1/dashboard', method: 'GET' },
			{ path: '/v1/admin/stats', method: 'GET' },
			{ path: '/v1/projects/proj_1/export/json', method: 'GET' },
			{ path: '/v1/projects/proj_1/pins/pin_1/screenshot', method: 'GET' }
		];

		for (const ep of endpoints) {
			const req = new Request(`http://localhost${ep.path}`, { method: ep.method });
			const res = await app.request(req, {}, env as any);
			expect(res.status).toBe(401);
		}
	});

	describe('injectPlayOverlay resilience', () => {
		it('correctly injects base href, WebGL buffer patch, and overlay script with build attrs', () => {
			const html =
				'<!DOCTYPE html><html><head><title>Game</title></head><body><div id="game"></div></body></html>';
			const res = injectPlayOverlay(html, 'proj_123', 'tok_abc', 'build_1', 'v1.2.0');
			expect(res).toContain('<head><base href="/play/proj_123/">');
			expect(res).toContain('preserveDrawingBuffer:true');
			expect(res).toContain(
				'<script src="/assets/overlay-widget.js" data-project="proj_123" data-session-token="tok_abc" data-build-id="build_1" data-build-version="v1.2.0"></script></body>'
			);
		});

		it('handles uppercase HEAD and BODY tags from custom game engines', () => {
			const html = '<HTML><HEAD><TITLE>Game</TITLE></HEAD><BODY><CANVAS></CANVAS></BODY></HTML>';
			const res = injectPlayOverlay(html, 'proj_456', 'tok_def');
			expect(res).toContain('<HEAD><base href="/play/proj_456/">');
			expect(res).toContain(
				'<script src="/assets/overlay-widget.js" data-project="proj_456" data-session-token="tok_def"></script></BODY>'
			);
		});

		it('gracefully prepends head patch and appends overlay script if tags are missing', () => {
			const html = '<canvas id="bareCanvas"></canvas>';
			const res = injectPlayOverlay(html, 'proj_789');
			expect(res.startsWith('<base href="/play/proj_789/">')).toBe(true);
			expect(res.endsWith('data-project="proj_789"></script>')).toBe(true);
		});
	});
});
