import { Hono } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import * as v from 'valibot';
import { eq } from 'drizzle-orm';
import { createD1Client, schema } from '@isitfun/db';
import { CreatePinMetadataSchema, TelemetryPayloadSchema, verifySession } from '@isitfun/shared';
import type { AppEnv } from '../../types';

const MAX_SCREENSHOT_BYTES = 1_500_000;

export const telemetryRouter = new Hono<AppEnv>()
	// POST /v1/telemetry - High-frequency telemetry ingestion directly to Durable Object
	.post('/', vValidator('json', TelemetryPayloadSchema), async (c) => {
		const payload = c.req.valid('json');
		const { sessionId, projectId, sessionToken } = payload;

		const isDev = c.env.ENVIRONMENT === 'development' || c.env.ENVIRONMENT === 'test';
		const secret = c.env.BETTER_AUTH_SECRET || (isDev ? 'dev-secret' : '');
		if (!secret) {
			return c.json({ error: 'Server misconfiguration: missing BETTER_AUTH_SECRET' }, 500);
		}

		if (sessionToken) {
			const isValid = await verifySession(sessionToken, projectId, secret);
			if (!isValid) {
				return c.json({ error: 'Unauthorized telemetry session token' }, 401);
			}
		} else if (!isDev) {
			return c.json({ error: 'Session token required for telemetry ingestion' }, 401);
		}

		if (projectId === 'demo') {
			return c.json({ status: 'demo_ignored' }, 200);
		}

		if (!c.env.TELEMETRY_BUFFER) {
			return c.json({ error: 'TELEMETRY_BUFFER binding not configured' }, 500);
		}

		const id = c.env.TELEMETRY_BUFFER.idFromName(sessionId);
		const stub = c.env.TELEMETRY_BUFFER.get(id);

		const response = await stub.fetch('https://do.internal', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		});

		const result = (await response.json()) as Record<string, unknown>;
		return c.json(result, response.status as 200 | 400 | 500);
	})
	// POST /v1/telemetry/pin - Capture zero-SDK screenshot + timestamp playtest pin
	.post('/pin', async (c) => {
		const isDev = c.env.ENVIRONMENT === 'development' || c.env.ENVIRONMENT === 'test';
		const secret = c.env.BETTER_AUTH_SECRET || (isDev ? 'dev-secret' : '');
		if (!secret) {
			return c.json({ error: 'Server misconfiguration: missing BETTER_AUTH_SECRET' }, 500);
		}

		let body: Record<string, string | File>;
		try {
			body = (await c.req.parseBody()) as Record<string, string | File>;
		} catch {
			return c.json({ error: 'Expected multipart/form-data payload' }, 400);
		}

		const rawMetadata = body.metadata;
		if (typeof rawMetadata !== 'string') {
			return c.json({ error: 'Missing metadata JSON field' }, 400);
		}

		let parsedJson: unknown;
		try {
			parsedJson = JSON.parse(rawMetadata);
		} catch {
			return c.json({ error: 'Invalid metadata JSON' }, 400);
		}

		const validated = v.safeParse(CreatePinMetadataSchema, parsedJson);
		if (!validated.success) {
			return c.json(
				{ error: validated.issues[0]?.message || 'Invalid pin metadata' },
				400
			);
		}

		const meta = validated.output;
		if (meta.sessionToken) {
			const valid = await verifySession(meta.sessionToken, meta.projectId, secret);
			if (!valid) {
				return c.json({ error: 'Unauthorized pin session token' }, 401);
			}
		} else if (!isDev) {
			return c.json({ error: 'Session token required for pin ingestion' }, 401);
		}

		const pinId = crypto.randomUUID();

		// Landing page public sandbox echoes ephemerally without DB/R2 persistence
		if (meta.projectId === 'demo') {
			return c.json({ success: true, demo: true, pinId });
		}

		const db = createD1Client(c.env.DB);
		const project = await db
			.select({ id: schema.projects.id })
			.from(schema.projects)
			.where(eq(schema.projects.id, meta.projectId))
			.get();

		if (!project) {
			return c.json({ error: 'Project not found' }, 404);
		}

		let screenshotR2Key: string | null = null;
		const screenshotFile = body.screenshot;
		if (screenshotFile && typeof screenshotFile !== 'string') {
			if (screenshotFile.size > MAX_SCREENSHOT_BYTES) {
				return c.json({ error: 'Screenshot exceeds 1.5 MB limit' }, 413);
			}
			if (screenshotFile.size > 0 && c.env.GAMES_BUCKET) {
				const ext = screenshotFile.type === 'image/jpeg' ? 'jpg' : 'webp';
				screenshotR2Key = `games/${meta.projectId}/pins/${pinId}.${ext}`;
				await c.env.GAMES_BUCKET.put(screenshotR2Key, await screenshotFile.arrayBuffer(), {
					httpMetadata: {
						contentType: screenshotFile.type || 'image/webp'
					}
				});
			}
		}

		const recentLogs = meta.recentLogs ? meta.recentLogs.slice(-10) : [];

		await db.insert(schema.playtestPins).values({
			id: pinId,
			projectId: meta.projectId,
			sessionId: meta.sessionId,
			gameBuildId: meta.gameBuildId || null,
			category: meta.category,
			elapsedSec: meta.elapsedSec,
			fps: meta.fps ?? null,
			note: meta.note?.trim() || null,
			recentLogsJson: JSON.stringify(recentLogs),
			screenshotR2Key,
			browserInfo: meta.browserInfo || c.req.header('user-agent') || null,
			gpuRenderer: meta.gpuRenderer || null,
			createdAt: new Date()
		});

		return c.json({ success: true, pinId }, 201);
	});
