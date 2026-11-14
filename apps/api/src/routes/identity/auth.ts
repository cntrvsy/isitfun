import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { createD1Client, schema } from '@isitfun/db';
import type { AppEnv } from '../../types';
import { getAuth } from '../../lib/auth';
import { ensurePersonalOrganization } from '../../lib/orgs';

const DEV_PERSONAS = {
	developer: {
		email: 'dev@local.isitfun',
		name: 'Local Developer',
		role: 'game_developer' as const
	},
	admin: {
		email: 'admin@local.isitfun',
		name: 'Local Admin',
		role: 'admin' as const
	},
	teammate: {
		email: 'teammate@local.isitfun',
		name: 'Local Teammate',
		role: 'game_developer' as const
	}
};

const DEV_PASSWORD = 'LocalDevPassword123!';

export const authRouter = new Hono<AppEnv>();

authRouter.post('/dev-login', async (c) => {
	const hostname = new URL(c.req.url).hostname;
	const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
	const isDevEnv = c.env.ENVIRONMENT === 'development' || c.env.ENVIRONMENT === 'test';
	if (c.env.ENVIRONMENT === 'production' || (!isLocal && !isDevEnv)) {
		return c.json({ error: 'Not found' }, 404);
	}

	const body = (await c.req.json().catch(() => ({}))) as { persona?: string };
	const personaKey =
		body.persona && body.persona in DEV_PERSONAS
			? (body.persona as keyof typeof DEV_PERSONAS)
			: 'developer';
	const target = DEV_PERSONAS[personaKey];

	const auth = getAuth(c.env, c.req.url);

	let authRes: Response = await auth.api.signInEmail({
		body: { email: target.email, password: DEV_PASSWORD },
		asResponse: true
	});
	if (!authRes.ok) {
		authRes = await auth.api.signUpEmail({
			body: { email: target.email, name: target.name, password: DEV_PASSWORD },
			asResponse: true
		});
	}
	if (!authRes.ok) {
		const errText = await authRes.text();
		return c.json({ error: `Dev auth failed: ${errText}` }, 500);
	}

	const db = createD1Client(c.env.DB);
	const existingUser = await db.query.user.findFirst({
		where: eq(schema.user.email, target.email)
	});
	if (existingUser) {
		await db
			.update(schema.user)
			.set({ role: target.role, emailVerified: true, name: target.name })
			.where(eq(schema.user.id, existingUser.id));
		await ensurePersonalOrganization(db, {
			id: existingUser.id,
			name: target.name
		});
	}

	const setCookies =
		typeof authRes.headers.getSetCookie === 'function'
			? authRes.headers.getSetCookie()
			: ([authRes.headers.get('set-cookie')].filter(Boolean) as string[]);
	for (const cookieStr of setCookies) {
		c.header('Set-Cookie', cookieStr, { append: true });
	}

	return c.json({
		success: true,
		persona: personaKey,
		user: {
			email: target.email,
			name: target.name,
			role: target.role
		}
	});
});

authRouter.all('/*', (c) => {
	const auth = getAuth(c.env, c.req.url);
	return auth.handler(c.req.raw);
});
