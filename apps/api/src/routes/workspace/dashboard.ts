import { Hono } from 'hono';
import { eq, and, inArray, desc, sql } from 'drizzle-orm';
import { createD1Client, schema } from '@isitfun/db';
import type { AppEnv } from '../../types';
import { sessionMiddleware, requireAuth } from '../../middleware/auth';

export const dashboardRouter = new Hono<AppEnv>()
	.use('*', sessionMiddleware, requireAuth)
	// GET /v1/dashboard - Retrieve solo playtest lab overview payload
	.get('/', async (c) => {
		const user = c.get('user')!;
		const db = createD1Client(c.env.DB);

		// 1. Ensure user has interactive Demo project
		const demoProjectId = `demo_${user.id}`;
		const existingDemo = await db
			.select()
			.from(schema.projects)
			.where(eq(schema.projects.id, demoProjectId))
			.get();

		if (!existingDemo) {
			try {
				await db
					.insert(schema.projects)
					.values({
						id: demoProjectId,
						userId: user.id,
						name: 'Interactive Demo (Ping Pong)',
						createdAt: new Date()
					})
					.onConflictDoNothing()
					.run();
			} catch (e) {
				console.error('[Dashboard] Failed to auto-create demo project:', e);
			}
		}

		// 2. Fetch user's projects
		const userProjects = await db
			.select()
			.from(schema.projects)
			.where(eq(schema.projects.userId, user.id))
			.orderBy(desc(schema.projects.createdAt))
			.all();

		const projectIds = userProjects.map((p) => p.id);
		const sessionStats: Record<
			string,
			{ totalSessions: number; funCount: number; ratedCount: number; crashCount: number }
		> = {};
		const pinCounts: Record<string, number> = {};
		const activeBuildByProject: Record<string, string> = {};
		const activeKeyByProject: Record<string, string> = {};

		if (projectIds.length > 0) {
			const sessionRows = await db
				.select({
					projectId: schema.telemetrySessions.projectId,
					sentiment: schema.telemetrySessions.sentiment,
					hasCrashed: schema.telemetrySessions.hasCrashed
				})
				.from(schema.telemetrySessions)
				.where(inArray(schema.telemetrySessions.projectId, projectIds))
				.all();

			for (const row of sessionRows) {
				if (!sessionStats[row.projectId]) {
					sessionStats[row.projectId] = {
						totalSessions: 0,
						funCount: 0,
						ratedCount: 0,
						crashCount: 0
					};
				}
				sessionStats[row.projectId].totalSessions++;
				if (row.hasCrashed) sessionStats[row.projectId].crashCount++;
				if (row.sentiment) {
					sessionStats[row.projectId].ratedCount++;
					if (row.sentiment === 'fun') sessionStats[row.projectId].funCount++;
				}
			}

			const pinRows = await db
				.select({
					projectId: schema.playtestPins.projectId,
					totalPins: sql<number>`count(*)`
				})
				.from(schema.playtestPins)
				.where(inArray(schema.playtestPins.projectId, projectIds))
				.groupBy(schema.playtestPins.projectId)
				.all();

			for (const row of pinRows) {
				pinCounts[row.projectId] = Number(row.totalPins || 0);
			}

			const activeBuilds = await db
				.select({
					projectId: schema.gameBuilds.projectId,
					versionString: schema.gameBuilds.versionString
				})
				.from(schema.gameBuilds)
				.where(
					and(
						inArray(schema.gameBuilds.projectId, projectIds),
						eq(schema.gameBuilds.isActive, true)
					)
				)
				.all();

			for (const b of activeBuilds) {
				activeBuildByProject[b.projectId] = b.versionString;
			}

			const activeKeys = await db
				.select({
					projectId: schema.projectAccessKeys.projectId,
					code: schema.projectAccessKeys.code
				})
				.from(schema.projectAccessKeys)
				.where(
					and(
						inArray(schema.projectAccessKeys.projectId, projectIds),
						eq(schema.projectAccessKeys.isActive, true)
					)
				)
				.orderBy(desc(schema.projectAccessKeys.createdAt))
				.all();

			for (const k of activeKeys) {
				if (!activeKeyByProject[k.projectId]) {
					activeKeyByProject[k.projectId] = k.code;
				}
			}
		}

		const projects = userProjects.map((project) => {
			const s = sessionStats[project.id] || {
				totalSessions: 0,
				funCount: 0,
				ratedCount: 0,
				crashCount: 0
			};
			return {
				id: project.id,
				name: project.name,
				createdAt: project.createdAt,
				requireKey: Boolean(activeKeyByProject[project.id]),
				defaultKey: activeKeyByProject[project.id] || null,
				activeBuildVersion: activeBuildByProject[project.id] || null,
				stats: {
					totalSessions: s.totalSessions,
					totalPins: pinCounts[project.id] || 0,
					funPercent: s.ratedCount > 0 ? Math.round((s.funCount / s.ratedCount) * 100) : null,
					crashCount: s.crashCount
				}
			};
		});

		return c.json({ projects });
	});
