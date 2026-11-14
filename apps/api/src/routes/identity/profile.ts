import { Hono } from 'hono';
import { eq, and } from 'drizzle-orm';
import { vValidator } from '@hono/valibot-validator';
import { createD1Client, schema } from '@isitfun/db';
import { UpdateProfileSchema } from '@isitfun/shared';
import type { AppEnv } from '../../types';
import { sessionMiddleware, requireAuth } from '../../middleware/auth';

export const profileRouter = new Hono<AppEnv>()
	.use('*', sessionMiddleware, requireAuth)
	// GET /v1/profile - Get current user profile and personal workspace name
	.get('/', async (c) => {
		const user = c.get('user')!;
		const db = createD1Client(c.env.DB);

		const userProfile = await db
			.select()
			.from(schema.profile)
			.where(eq(schema.profile.userId, user.id))
			.get();

		const personalOrg = await db
			.select({ name: schema.organizations.name })
			.from(schema.organizations)
			.where(
				and(eq(schema.organizations.ownerId, user.id), eq(schema.organizations.type, 'personal'))
			)
			.get();

		return c.json({
			profile: userProfile || null,
			personalOrgName: personalOrg?.name || null
		});
	})
	// PATCH /v1/profile - Upsert user profile and sync identity/personal workspace
	.patch('/', vValidator('json', UpdateProfileSchema), async (c) => {
		const user = c.get('user')!;
		const data = c.req.valid('json');
		const db = createD1Client(c.env.DB);

		const firstName = data.firstName.trim();
		const lastName = data.lastName.trim();
		const fullName = `${firstName} ${lastName}`.trim();
		const orgName = data.organizationName?.trim() || null;
		const now = new Date();

		await db
			.update(schema.user)
			.set({
				name: fullName,
				updatedAt: now
			})
			.where(eq(schema.user.id, user.id));

		if (orgName) {
			await db
				.update(schema.organizations)
				.set({ name: orgName })
				.where(
					and(eq(schema.organizations.ownerId, user.id), eq(schema.organizations.type, 'personal'))
				);
		}

		const existingProfile = await db
			.select()
			.from(schema.profile)
			.where(eq(schema.profile.userId, user.id))
			.get();

		if (existingProfile) {
			await db
				.update(schema.profile)
				.set({
					firstName,
					lastName,
					organizationName: orgName,
					updatedAt: now
				})
				.where(eq(schema.profile.userId, user.id));
		} else {
			await db.insert(schema.profile).values({
				userId: user.id,
				firstName,
				lastName,
				organizationName: orgName,
				updatedAt: now
			});
		}

		return c.json({ success: true });
	});
