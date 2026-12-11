import { describe, it, expect, vi } from 'vitest';

vi.mock('$env/dynamic/private', () => ({
	env: { DATABASE_URL: 'file:test.db' }
}));

vi.mock('better-auth/svelte-kit', () => ({
	svelteKitHandler: vi.fn(({ resolve, event }: any) => resolve(event))
}));

import { handleSecurity, handleDrifter, handleDrifterEarly } from '../../src/hooks.server';

describe('Server Security & Referer Hook', () => {
	it('blocks game playtest iframe referers from targeting developer portal or project API routes', async () => {
		const event: any = {
			request: new Request('http://localhost/portal/dashboard', {
				headers: { referer: 'http://localhost/play/proj_1/index.html' }
			}),
			url: new URL('http://localhost/portal/dashboard'),
			locals: {},
			cookies: { get: vi.fn(), set: vi.fn() }
		};

		const resolve = vi.fn().mockResolvedValue(new Response('OK', { status: 200 }));

		const response = await handleSecurity({ event, resolve });
		expect(response.status).toBe(403);
		expect(resolve).not.toHaveBeenCalled();

		const apiEvent: any = {
			request: new Request('http://localhost/v1/projects/proj_1', {
				headers: { referer: 'http://localhost/play/proj_1/index.html' }
			}),
			url: new URL('http://localhost/v1/projects/proj_1'),
			locals: {},
			cookies: { get: vi.fn(), set: vi.fn() }
		};
		const apiRes = await handleSecurity({ event: apiEvent, resolve });
		expect(apiRes.status).toBe(403);
	});

	it('allows game playtest iframe referers to target /v1/telemetry and /v1/telemetry/pin', async () => {
		const event: any = {
			request: new Request('http://localhost/v1/telemetry/pin', {
				headers: { referer: 'http://localhost/play/proj_1/index.html' }
			}),
			url: new URL('http://localhost/v1/telemetry/pin'),
			locals: {},
			cookies: { get: vi.fn(), set: vi.fn() }
		};

		const resolve = vi.fn().mockResolvedValue(new Response('Telemetry OK', { status: 200 }));

		const response = await handleSecurity({ event, resolve });
		expect(response.status).toBe(200);
	});
});

describe('Drifter Platform Maintenance Kill-Switch', () => {
	it('blocks non-admin requests when DISABLED is true even if override param is passed', async () => {
		const event: any = {
			request: new Request('http://localhost/portal/dashboard?override=true'),
			url: new URL('http://localhost/portal/dashboard?override=true'),
			locals: { user: { role: 'game_developer' } },
			platform: {
				env: {
					DRIFTER_CONTROL: {
						get: vi.fn().mockResolvedValue('true')
					}
				}
			}
		};

		const resolve = vi.fn().mockResolvedValue(new Response('OK', { status: 200 }));
		const response = await handleDrifter({ event, resolve });

		expect(response.status).toBe(503);
		expect(resolve).not.toHaveBeenCalled();
	});

	it('allows admin users with override param when platform is disabled', async () => {
		const event: any = {
			request: new Request('http://localhost/portal/dashboard?override=true'),
			url: new URL('http://localhost/portal/dashboard?override=true'),
			locals: { user: { role: 'admin' } },
			platform: {
				env: {
					DRIFTER_CONTROL: {
						get: vi.fn().mockResolvedValue('true')
					}
				}
			}
		};

		const resolve = vi.fn().mockResolvedValue(new Response('Admin OK', { status: 200 }));
		const response = await handleDrifter({ event, resolve });

		expect(response.status).toBe(200);
		expect(resolve).toHaveBeenCalled();
	});

	it('immediately blocks /play/* and /v1/telemetry at the early edge gate before touching API/D1/R2', async () => {
		const kvGet = vi.fn().mockResolvedValue('true');
		const drifterNamespace = { get: kvGet };

		const playEvent: any = {
			request: new Request('http://localhost/play/proj_1/index.html'),
			url: new URL('http://localhost/play/proj_1/index.html'),
			locals: {},
			platform: { env: { DRIFTER_CONTROL: drifterNamespace } }
		};
		const resolve = vi.fn().mockResolvedValue(new Response('OK', { status: 200 }));

		const res1 = await handleDrifterEarly({ event: playEvent, resolve });
		expect(res1.status).toBe(503);
		expect(resolve).not.toHaveBeenCalled();

		const telemetryEvent: any = {
			request: new Request('http://localhost/v1/telemetry'),
			url: new URL('http://localhost/v1/telemetry'),
			locals: {},
			platform: { env: { DRIFTER_CONTROL: drifterNamespace } }
		};
		const res2 = await handleDrifterEarly({ event: telemetryEvent, resolve });
		expect(res2.status).toBe(503);
		expect(kvGet).toHaveBeenCalledTimes(1);
	});
});
