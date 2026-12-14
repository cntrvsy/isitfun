import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { vValidator } from '@hono/valibot-validator';
import * as v from 'valibot';
import { createD1Client, schema } from '@isitfun/db';
import {
	CreateProjectSchema,
	UpdateProjectSchema,
	CreateAccessKeySchema,
	InitBuildSchema,
	PublishBuildSchema,
	BETA_LIMITS,
	validateAccessKey
} from '@isitfun/shared';
import type { AppEnv } from '../../types';
import type { ReadableStream as CFReadableStream } from '@cloudflare/workers-types';
import { sessionMiddleware, requireAuth } from '../../middleware/auth';
import { guessContentType, guessContentEncoding } from '../../lib/r2';
import { requireProjectAccess } from '../../lib/auth-guard';

export const projectsRouter = new Hono<AppEnv>()
	// POST /v1/projects/:id/verify-key - Verify access key for gated playtests
	.post(
		'/:id/verify-key',
		vValidator('json', v.object({ password: v.optional(v.string()) })),
		async (c) => {
			const projectId = c.req.param('id');
			const body = c.req.valid('json');
			const passwordInput = String(body.password || '').trim();
			const db = createD1Client(c.env.DB);

			if (!passwordInput) {
				return c.json({ valid: false, reason: 'missing_password' }, 400);
			}

			const project = await db
				.select({ id: schema.projects.id })
				.from(schema.projects)
				.where(eq(schema.projects.id, projectId))
				.get();

			if (!project) return c.json({ error: 'Project not found' }, 404);

			const keys = await db
				.select()
				.from(schema.projectAccessKeys)
				.where(
					and(
						eq(schema.projectAccessKeys.projectId, projectId),
						eq(schema.projectAccessKeys.isActive, true)
					)
				)
				.all();

			const matchingKey = keys.find((k) => k.code.toUpperCase() === passwordInput.toUpperCase());

			if (matchingKey) {
				const validation = validateAccessKey(matchingKey);
				if (!validation.valid) {
					return c.json({ valid: false, reason: validation.reason }, 400);
				}
				return c.json({ valid: true, isKey: true, key: matchingKey.code });
			}

			return c.json({ valid: false, reason: 'incorrect_key' }, 400);
		}
	)
	// GET /v1/projects/:id/public - Public metadata for playtester gate screen
	.get('/:id/public', async (c) => {
		const projectId = c.req.param('id');
		const db = createD1Client(c.env.DB);

		const project = await db
			.select({
				id: schema.projects.id,
				name: schema.projects.name
			})
			.from(schema.projects)
			.where(eq(schema.projects.id, projectId))
			.get();

		if (!project) return c.json({ error: 'Project not found' }, 404);

		const activeKeys = await db
			.select({ id: schema.projectAccessKeys.id })
			.from(schema.projectAccessKeys)
			.where(
				and(
					eq(schema.projectAccessKeys.projectId, projectId),
					eq(schema.projectAccessKeys.isActive, true)
				)
			)
			.all();

		return c.json({
			id: project.id,
			name: project.name,
			hasActiveKeys: activeKeys.length > 0
		});
	})
	// Authenticated Lab Management Routes
	.use('*', sessionMiddleware, requireAuth)
	// GET /v1/projects - List user's projects
	.get('/', async (c) => {
		const user = c.get('user')!;
		const db = createD1Client(c.env.DB);

		const projects = await db
			.select()
			.from(schema.projects)
			.where(eq(schema.projects.userId, user.id))
			.orderBy(desc(schema.projects.createdAt))
			.all();

		return c.json({ projects });
	})
	// POST /v1/projects - Create a new project with optional default playtest access key
	.post('/', vValidator('json', CreateProjectSchema), async (c) => {
		const user = c.get('user')!;
		const data = c.req.valid('json');
		const db = createD1Client(c.env.DB);

		const projectId = schema.generateNanoID(12);
		const isPublic = data.accessMode === 'public';

		await db.insert(schema.projects).values({
			id: projectId,
			userId: user.id,
			name: data.name.trim(),
			createdAt: new Date()
		});

		if (isPublic) {
			return c.json({ success: true, projectId, defaultKey: null }, 201);
		}

		const defaultKey = schema.generateNanoID(6).toUpperCase();
		await db.insert(schema.projectAccessKeys).values({
			id: crypto.randomUUID(),
			projectId,
			name: 'Default Playtest Key',
			code: defaultKey,
			maxUses: BETA_LIMITS.maxKeyUsesDefault,
			usedCount: 0,
			isActive: true,
			createdAt: new Date()
		});

		return c.json({ success: true, projectId, defaultKey }, 201);
	})
	// GET /v1/projects/:id - Full Playtest Lab payload (pins, build comparisons, keys, sessions)
	.get('/:id', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const db = createD1Client(c.env.DB);

		const { project } = await requireProjectAccess(db, projectId, user);

		const [accessKeys, builds, pins, sessions] = await Promise.all([
			db
				.select()
				.from(schema.projectAccessKeys)
				.where(eq(schema.projectAccessKeys.projectId, projectId))
				.orderBy(desc(schema.projectAccessKeys.createdAt))
				.all(),
			db
				.select()
				.from(schema.gameBuilds)
				.where(eq(schema.gameBuilds.projectId, projectId))
				.orderBy(desc(schema.gameBuilds.uploadedAt))
				.all(),
			db
				.select()
				.from(schema.playtestPins)
				.where(eq(schema.playtestPins.projectId, projectId))
				.orderBy(desc(schema.playtestPins.createdAt))
				.limit(150)
				.all(),
			db
				.select()
				.from(schema.telemetrySessions)
				.where(eq(schema.telemetrySessions.projectId, projectId))
				.orderBy(desc(schema.telemetrySessions.createdAt))
				.limit(150)
				.all()
		]);

		const buildVersionMap: Record<string, string> = {};
		for (const b of builds) {
			buildVersionMap[b.id] = b.versionString;
		}

		// Compute per-build comparison summaries
		const buildSummaries = builds.map((b) => {
			const buildSessions = sessions.filter((s) => s.gameBuildId === b.id);
			const buildPins = pins.filter((p) => p.gameBuildId === b.id);
			const totalDuration = buildSessions.reduce((acc, s) => acc + (s.duration || 0), 0);
			const ratedSessions = buildSessions.filter((s) => Boolean(s.sentiment));
			const funCount = ratedSessions.filter((s) => s.sentiment === 'fun').length;
			const crashCount = buildSessions.filter((s) => s.hasCrashed).length;

			return {
				buildId: b.id,
				versionString: b.versionString,
				isActive: b.isActive,
				uploadedAt: b.uploadedAt,
				totalSizeBytes: b.totalSizeBytes,
				sessionCount: buildSessions.length,
				avgDurationSec:
					buildSessions.length > 0 ? Math.round(totalDuration / buildSessions.length) : 0,
				funCount,
				ratedCount: ratedSessions.length,
				funPercent:
					ratedSessions.length > 0 ? Math.round((funCount / ratedSessions.length) * 100) : null,
				crashCount,
				pinCount: buildPins.length
			};
		});

		const formattedPins = pins.map((p) => {
			let recentLogs: Array<{ event: string; data?: unknown; timestamp?: number }> = [];
			if (p.recentLogsJson) {
				try {
					const parsed = JSON.parse(p.recentLogsJson);
					if (Array.isArray(parsed)) recentLogs = parsed;
				} catch {
					recentLogs = [];
				}
			}
			return {
				id: p.id,
				projectId: p.projectId,
				sessionId: p.sessionId,
				gameBuildId: p.gameBuildId,
				buildVersion: p.gameBuildId ? buildVersionMap[p.gameBuildId] || null : null,
				category: p.category,
				elapsedSec: p.elapsedSec,
				fps: p.fps,
				note: p.note,
				recentLogs,
				hasScreenshot: Boolean(p.screenshotR2Key),
				browserInfo: p.browserInfo,
				gpuRenderer: p.gpuRenderer,
				createdAt: p.createdAt
			};
		});

		const formattedSessions = sessions.map((s) => ({
			...s,
			buildVersion: s.gameBuildId ? buildVersionMap[s.gameBuildId] || null : null
		}));

		const activeKey = accessKeys.find((k) => k.isActive);

		return c.json({
			project,
			requireKey: Boolean(activeKey),
			defaultKey: activeKey?.code || null,
			accessKeys,
			builds,
			pins: formattedPins,
			buildSummaries,
			sessions: formattedSessions
		});
	})
	// GET /v1/projects/:id/pins/:pinId/screenshot - Authenticated R2 stream for captured pin image
	.get('/:id/pins/:pinId/screenshot', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const pinId = c.req.param('pinId');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const pin = await db
			.select()
			.from(schema.playtestPins)
			.where(and(eq(schema.playtestPins.id, pinId), eq(schema.playtestPins.projectId, projectId)))
			.get();

		if (!pin || !pin.screenshotR2Key) {
			return c.json({ error: 'Screenshot not found' }, 404);
		}

		const bucket = c.env.GAMES_BUCKET;
		if (!bucket) {
			return c.json({ error: 'Storage binding missing' }, 500);
		}

		const object = await bucket.get(pin.screenshotR2Key);
		if (!object) {
			return c.json({ error: 'Screenshot file missing from storage' }, 404);
		}

		return new Response(object.body as unknown as BodyInit, {
			status: 200,
			headers: {
				'Content-Type': object.httpMetadata?.contentType || 'image/webp',
				'Cache-Control': 'private, max-age=3600'
			}
		});
	})
	// DELETE /v1/projects/:id/pins/:pinId - Delete a playtest pin & its R2 screenshot
	.delete('/:id/pins/:pinId', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const pinId = c.req.param('pinId');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const pin = await db
			.select()
			.from(schema.playtestPins)
			.where(and(eq(schema.playtestPins.id, pinId), eq(schema.playtestPins.projectId, projectId)))
			.get();

		if (!pin) {
			return c.json({ error: 'Pin not found' }, 404);
		}

		if (pin.screenshotR2Key && c.env.GAMES_BUCKET) {
			try {
				await c.env.GAMES_BUCKET.delete(pin.screenshotR2Key);
			} catch (err) {
				console.warn('[Pin Delete] Failed removing screenshot from R2:', err);
			}
		}

		await db
			.delete(schema.playtestPins)
			.where(and(eq(schema.playtestPins.id, pinId), eq(schema.playtestPins.projectId, projectId)));

		return c.json({ success: true });
	})
	// POST /v1/projects/:id/access-mode - Toggle key gate vs public playtest mode
	.post(
		'/:id/access-mode',
		vValidator('json', v.object({ requireKey: v.boolean() })),
		async (c) => {
			const user = c.get('user')!;
			const projectId = c.req.param('id');
			const { requireKey } = c.req.valid('json');
			const db = createD1Client(c.env.DB);

			await requireProjectAccess(db, projectId, user);

			if (!requireKey) {
				await db
					.update(schema.projectAccessKeys)
					.set({ isActive: false })
					.where(eq(schema.projectAccessKeys.projectId, projectId));
			} else {
				const existingKeys = await db
					.select()
					.from(schema.projectAccessKeys)
					.where(eq(schema.projectAccessKeys.projectId, projectId))
					.all();

				if (existingKeys.length > 0) {
					await db
						.update(schema.projectAccessKeys)
						.set({ isActive: true })
						.where(eq(schema.projectAccessKeys.projectId, projectId));
				} else {
					const defaultKey = schema.generateNanoID(6).toUpperCase();
					await db.insert(schema.projectAccessKeys).values({
						id: crypto.randomUUID(),
						projectId,
						name: 'Default Playtest Key',
						code: defaultKey,
						maxUses: BETA_LIMITS.maxKeyUsesDefault,
						usedCount: 0,
						isActive: true,
						createdAt: new Date()
					});
				}
			}

			return c.json({ success: true, requireKey });
		}
	)
	// PATCH /v1/projects/:id - Rename project
	.patch('/:id', vValidator('json', UpdateProjectSchema), async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const data = c.req.valid('json');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		if (data.name) {
			await db
				.update(schema.projects)
				.set({ name: data.name.trim() })
				.where(eq(schema.projects.id, projectId));
		}

		return c.json({ success: true });
	})
	// DELETE /v1/projects/:id - Delete project and clean up all R2 objects
	.delete('/:id', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const bucket = c.env.GAMES_BUCKET;
		if (bucket) {
			try {
				let cursor: string | undefined;
				do {
					const listResult = await bucket.list({ prefix: `games/${projectId}/`, cursor });
					if (listResult.objects.length > 0) {
						await bucket.delete(listResult.objects.map((o) => o.key));
					}
					cursor = listResult.truncated ? listResult.cursor : undefined;
				} while (cursor);
			} catch (err) {
				console.error('[Project Delete] Failed to purge R2 objects:', err);
			}
		}

		await db.delete(schema.projects).where(eq(schema.projects.id, projectId));
		return c.json({ success: true });
	})
	// POST /v1/projects/:id/keys - Generate a new playtest access key
	.post('/:id/keys', vValidator('json', CreateAccessKeySchema), async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const data = c.req.valid('json');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const keyId = crypto.randomUUID();
		const code = schema.generateNanoID(6).toUpperCase();

		await db.insert(schema.projectAccessKeys).values({
			id: keyId,
			projectId,
			name: data.name.trim(),
			code,
			maxUses: data.maxUses ?? null,
			usedCount: 0,
			expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
			isActive: true,
			createdAt: new Date()
		});

		return c.json({ success: true, key: { id: keyId, code, name: data.name.trim() } }, 201);
	})
	// PATCH /v1/projects/keys/:keyId - Toggle active status
	.patch('/keys/:keyId', vValidator('json', v.object({ isActive: v.boolean() })), async (c) => {
		const user = c.get('user')!;
		const keyId = c.req.param('keyId');
		const { isActive } = c.req.valid('json');
		const db = createD1Client(c.env.DB);

		const keyRecord = await db
			.select()
			.from(schema.projectAccessKeys)
			.where(eq(schema.projectAccessKeys.id, keyId))
			.get();

		if (!keyRecord) return c.json({ error: 'Key not found' }, 404);

		await requireProjectAccess(db, keyRecord.projectId, user);

		await db
			.update(schema.projectAccessKeys)
			.set({ isActive })
			.where(eq(schema.projectAccessKeys.id, keyId));

		return c.json({ success: true });
	})
	// DELETE /v1/projects/keys/:keyId - Revoke and delete key
	.delete('/keys/:keyId', async (c) => {
		const user = c.get('user')!;
		const keyId = c.req.param('keyId');
		const db = createD1Client(c.env.DB);

		const keyRecord = await db
			.select()
			.from(schema.projectAccessKeys)
			.where(eq(schema.projectAccessKeys.id, keyId))
			.get();

		if (!keyRecord) return c.json({ error: 'Key not found' }, 404);

		await requireProjectAccess(db, keyRecord.projectId, user);

		await db.delete(schema.projectAccessKeys).where(eq(schema.projectAccessKeys.id, keyId));
		return c.json({ success: true });
	})
	// GET /v1/projects/:id/builds - List versioned builds
	.get('/:id/builds', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const builds = await db
			.select()
			.from(schema.gameBuilds)
			.where(eq(schema.gameBuilds.projectId, projectId))
			.orderBy(desc(schema.gameBuilds.uploadedAt))
			.all();

		return c.json({ builds });
	})
	// POST /v1/projects/:id/builds/init - Initialize a new versioned build
	.post('/:id/builds/init', vValidator('json', InitBuildSchema), async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const body = c.req.valid('json');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const buildId = crypto.randomUUID();
		const r2FolderPath = `games/${projectId}/builds/${buildId}`;

		await db.insert(schema.gameBuilds).values({
			id: buildId,
			projectId,
			versionString: body.versionString || '1.0.0',
			r2FolderPath,
			totalSizeBytes: 0,
			isActive: false,
			uploadedAt: new Date()
		});

		return c.json({ success: true, buildId, r2FolderPath }, 201);
	})
	// POST /v1/projects/:id/builds/:buildId/upload - Upload file chunk to R2
	.post('/:id/builds/:buildId/upload', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const buildId = c.req.param('buildId');
		const rawPath = c.req.query('path');
		const db = createD1Client(c.env.DB);

		if (!rawPath) {
			return c.json({ error: 'Missing path query parameter' }, 400);
		}

		const normalizedPath = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
		if (
			normalizedPath.includes('..') ||
			normalizedPath.includes('\0') ||
			normalizedPath.startsWith('/') ||
			!normalizedPath.trim()
		) {
			return c.json({ error: 'Invalid or unsafe file path' }, 400);
		}

		await requireProjectAccess(db, projectId, user);

		const contentLengthHeader = c.req.header('content-length');
		if (!contentLengthHeader || isNaN(Number(contentLengthHeader))) {
			return c.json({ error: 'Length Required: Content-Length header is missing or invalid' }, 411);
		}

		const contentLength = Number(contentLengthHeader);
		if (contentLength <= 0 || contentLength > BETA_LIMITS.maxUploadMb * 1024 * 1024) {
			return c.json({ error: `File size exceeds ${BETA_LIMITS.maxUploadMb} MB beta limit` }, 413);
		}

		const bucket = c.env.GAMES_BUCKET;
		if (!bucket) {
			return c.json({ error: 'GAMES_BUCKET binding missing' }, 500);
		}

		const r2Key = `games/${projectId}/builds/${buildId}/${normalizedPath}`;
		const body = c.req.raw.body;
		if (!body) {
			return c.json({ error: 'Empty file body' }, 400);
		}

		const contentType = guessContentType(normalizedPath);
		const contentEncoding = guessContentEncoding(normalizedPath);

		try {
			await bucket.put(r2Key, body as unknown as CFReadableStream, {
				httpMetadata: {
					contentType,
					...(contentEncoding ? { contentEncoding } : {})
				}
			});

			return c.json({ success: true, key: r2Key, size: contentLength });
		} catch (err) {
			console.error('[Build Upload] Failed to upload chunk to R2:', err);
			return c.json({ error: 'R2 chunk upload failed' }, 500);
		}
	})
	// POST /v1/projects/:id/builds/:buildId/publish - Activate build and prune builds > 5
	.post('/:id/builds/:buildId/publish', vValidator('json', PublishBuildSchema), async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const buildId = c.req.param('buildId');
		const body = c.req.valid('json');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const build = await db
			.select()
			.from(schema.gameBuilds)
			.where(and(eq(schema.gameBuilds.id, buildId), eq(schema.gameBuilds.projectId, projectId)))
			.get();

		if (!build) {
			return c.json({ error: 'Build not found' }, 404);
		}

		await db
			.update(schema.gameBuilds)
			.set({ isActive: false })
			.where(eq(schema.gameBuilds.projectId, projectId));

		await db
			.update(schema.gameBuilds)
			.set({
				isActive: true,
				totalSizeBytes: body.totalSizeBytes || build.totalSizeBytes || 0,
				uploadedAt: new Date()
			})
			.where(eq(schema.gameBuilds.id, buildId));

		const bucket = c.env.GAMES_BUCKET;
		const allBuilds = await db
			.select()
			.from(schema.gameBuilds)
			.where(eq(schema.gameBuilds.projectId, projectId))
			.orderBy(desc(schema.gameBuilds.uploadedAt))
			.all();

		const buildsToPrune = allBuilds.slice(5);
		if (bucket && buildsToPrune.length > 0) {
			c.executionCtx.waitUntil(
				(async () => {
					for (const pb of buildsToPrune) {
						try {
							const listResult = await bucket.list({
								prefix: `games/${projectId}/builds/${pb.id}/`
							});
							if (listResult.objects.length > 0) {
								await bucket.delete(listResult.objects.map((o) => o.key));
							}
							await db.delete(schema.gameBuilds).where(eq(schema.gameBuilds.id, pb.id));
						} catch (pruneErr) {
							console.warn('[Builds] Failed auto-pruning prior build:', pruneErr);
						}
					}
				})()
			);
		}

		return c.json({ success: true, activeBuildId: buildId });
	})
	// GET /v1/projects/:id/sessions/:sessionId - Get raw session JSON from R2
	.get('/:id/sessions/:sessionId', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const sessionId = c.req.param('sessionId');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const bucket = c.env.GAMES_BUCKET;
		const r2Key = `games/${projectId}/sessions/${sessionId}.json`;

		if (!bucket) {
			return c.json({ error: 'GAMES_BUCKET binding missing' }, 500);
		}

		const object = await bucket.get(r2Key);
		if (!object) return c.json({ error: 'Session details not found in storage' }, 404);

		const rawJson = await object.text();
		try {
			return c.json(JSON.parse(rawJson));
		} catch {
			return c.json({ error: 'Failed to parse session JSON' }, 500);
		}
	})
	// DELETE /v1/projects/:id/sessions/:sessionId - Delete session log from R2 and D1
	.delete('/:id/sessions/:sessionId', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const sessionId = c.req.param('sessionId');
		const db = createD1Client(c.env.DB);

		await requireProjectAccess(db, projectId, user);

		const bucket = c.env.GAMES_BUCKET;
		if (bucket) {
			try {
				await bucket.delete(`games/${projectId}/sessions/${sessionId}.json`);
			} catch (err) {
				console.error('[Session Delete] R2 delete failed:', err);
			}
		}

		await db
			.delete(schema.telemetrySessions)
			.where(
				and(
					eq(schema.telemetrySessions.id, sessionId),
					eq(schema.telemetrySessions.projectId, projectId)
				)
			);

		return c.json({ success: true });
	})
	// GET /v1/projects/:id/export/json - Export project builds, pins & sessions as JSON
	.get('/:id/export/json', async (c) => {
		const user = c.get('user')!;
		const projectId = c.req.param('id');
		const db = createD1Client(c.env.DB);

		const { project } = await requireProjectAccess(db, projectId, user);

		const [builds, pins, sessions] = await Promise.all([
			db
				.select()
				.from(schema.gameBuilds)
				.where(eq(schema.gameBuilds.projectId, projectId))
				.orderBy(desc(schema.gameBuilds.uploadedAt))
				.all(),
			db
				.select()
				.from(schema.playtestPins)
				.where(eq(schema.playtestPins.projectId, projectId))
				.orderBy(desc(schema.playtestPins.createdAt))
				.all(),
			db
				.select()
				.from(schema.telemetrySessions)
				.where(eq(schema.telemetrySessions.projectId, projectId))
				.orderBy(desc(schema.telemetrySessions.createdAt))
				.all()
		]);

		return c.json(
			{
				exportedAt: new Date().toISOString(),
				project: { id: project.id, name: project.name, createdAt: project.createdAt },
				builds,
				pins,
				sessions
			},
			200,
			{
				'Content-Disposition': `attachment; filename="project_${projectId}_export.json"`
			}
		);
	});
