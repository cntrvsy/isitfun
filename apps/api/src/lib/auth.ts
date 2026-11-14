import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { createD1Client, schema } from '@isitfun/db';
import type { Bindings } from '../types';
import { ensurePersonalOrganization } from './orgs';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const authCache = new WeakMap<object, any>();

export function getAuth(env: Bindings, requestURL?: string) {
	const dbKey = env.DB as object;
	if (authCache.has(dbKey)) {
		return authCache.get(dbKey);
	}

	const db = createD1Client(env.DB);
	const baseURL =
		env.BETTER_AUTH_URL ||
		(requestURL ? new URL(requestURL).origin : 'https://isitfun.frstudios.co.ke');

	const trustedOrigins = [
		'https://isitfun.frstudios.co.ke',
		'http://localhost:5173',
		'http://localhost:8787',
		baseURL,
		...(env.TRUSTED_ORIGINS?.split(',') || [])
	]
		.map((o) => o.trim())
		.filter(Boolean);

	// Dynamically configure social providers if keys are present
	const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
	if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
		socialProviders.github = {
			clientId: env.GITHUB_CLIENT_ID,
			clientSecret: env.GITHUB_CLIENT_SECRET
		};
	}
	if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
		socialProviders.google = {
			clientId: env.GOOGLE_CLIENT_ID,
			clientSecret: env.GOOGLE_CLIENT_SECRET
		};
	}

	let isLocalRequest = false;
	if (requestURL) {
		try {
			isLocalRequest = ['localhost', '127.0.0.1'].includes(new URL(requestURL).hostname);
		} catch {
			isLocalRequest = false;
		}
	}
	const isDev =
		env.ENVIRONMENT === 'development' ||
		env.ENVIRONMENT === 'test' ||
		(isLocalRequest && env.ENVIRONMENT !== 'production');
	const secret = env.BETTER_AUTH_SECRET;
	if (!isDev && (!secret || secret === 'dev-secret-change-in-production')) {
		throw new Error(
			'[FATAL] BETTER_AUTH_SECRET must be securely configured in staging and production'
		);
	}
	const authSecret = secret || 'dev-secret-change-in-production';

	const instance = betterAuth({
		basePath: '/v1/auth',
		baseURL,
		secret: authSecret,
		database: drizzleAdapter(db, {
			provider: 'sqlite',
			schema: {
				user: schema.user,
				session: schema.session,
				account: schema.account,
				verification: schema.verification
			}
		}),
		trustedOrigins,
		emailAndPassword: isDev
			? {
					enabled: true,
					requireEmailVerification: false
				}
			: undefined,
		socialProviders: Object.keys(socialProviders).length > 0 ? socialProviders : undefined,
		user: {
			additionalFields: {
				role: {
					type: 'string',
					defaultValue: 'game_developer',
					input: false
				}
			}
		},
		databaseHooks: {
			user: {
				create: {
					after: async (newUser) => {
						try {
							await ensurePersonalOrganization(db, newUser);
						} catch (err) {
							console.error('[auth] Failed to auto-create personal organization:', err);
						}
					}
				}
			}
		},
		advanced: {
			defaultCookieAttributes: {
				path: '/',
				sameSite: 'lax',
				secure: !isDev
			}
		}
	});

	authCache.set(dbKey, instance);
	return instance;
}

export type Auth = ReturnType<typeof getAuth>;
