import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getApiBaseUrl } from '#lib/api/config.js';

function safeDecodeCookieValue(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

export const load: PageServerLoad = async (event) => {
	const rawCallback = event.url.searchParams.get('callbackURL');
	const isSafePortalPath =
		Boolean(rawCallback) &&
		rawCallback!.startsWith('/portal') &&
		!rawCallback!.startsWith('//');
	const callbackURL = isSafePortalPath ? rawCallback! : '/portal/dashboard';

	if (event.locals.user) {
		if (isSafePortalPath) {
			return redirect(302, rawCallback!);
		}
		if (event.locals.user.role === 'admin') {
			return redirect(302, '/portal/admin');
		}
		return redirect(302, '/portal/dashboard');
	}

	const hasPendingInvite =
		Boolean(event.cookies.get('pending_invite_token')) ||
		event.url.searchParams.get('invite') === '1';

	return {
		hasPendingInvite,
		callbackURL,
		isDev: import.meta.env.DEV
	};
};

export const actions: Actions = {
	devLogin: async (event) => {
		if (!import.meta.env.DEV) {
			return fail(403, { error: 'Dev sign-in is disabled outside local development.' });
		}

		const formData = await event.request.formData();
		const rawPersona = String(formData.get('persona') || 'developer');
		const persona =
			rawPersona === 'admin' || rawPersona === 'teammate' ? rawPersona : 'developer';
		const rawCallback = String(formData.get('callbackURL') || '').trim();
		const safeCallback =
			rawCallback.startsWith('/portal') && !rawCallback.startsWith('//')
				? rawCallback
				: '/portal/dashboard';

		const baseUrl = getApiBaseUrl(event.platform);
		let res: Response;
		try {
			res = await fetch(`${baseUrl}/v1/auth/dev-login`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ persona })
			});
		} catch (err) {
			console.error('[devLogin] Failed to reach API server:', err);
			return fail(503, {
				error: 'Could not reach local API server. Make sure apps/api dev server is running.'
			});
		}

		if (!res.ok) {
			return fail(res.status || 500, {
				error: 'Local dev sign-in failed. Make sure the API dev server is running.'
			});
		}

		const setCookies =
			typeof res.headers.getSetCookie === 'function'
				? res.headers.getSetCookie()
				: ([res.headers.get('set-cookie')].filter(Boolean) as string[]);

		for (const cookieStr of setCookies) {
			const firstPart = cookieStr.split(';')[0]?.trim();
			if (!firstPart) continue;
			const eqIdx = firstPart.indexOf('=');
			if (eqIdx <= 0) continue;
			const cookieName = firstPart.slice(0, eqIdx).trim();
			const rawCookieVal = firstPart.slice(eqIdx + 1).trim();
			event.cookies.set(cookieName, safeDecodeCookieValue(rawCookieVal), {
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: false,
				maxAge: 60 * 60 * 24 * 7
			});
		}

		const destination =
			persona === 'admin' && safeCallback === '/portal/dashboard'
				? '/portal/admin'
				: safeCallback;
		return redirect(303, destination);
	},

	signOut: async (event) => {
		const baseUrl = getApiBaseUrl(event.platform);
		await fetch(`${baseUrl}/v1/auth/sign-out`, {
			method: 'POST',
			headers: { cookie: event.request.headers.get('cookie') || '' }
		}).catch(() => {});

		event.cookies.delete('better-auth.session_token', { path: '/' });
		event.cookies.delete('__Secure-better-auth.session_token', { path: '/' });
		return redirect(302, '/auth');
	}
};
