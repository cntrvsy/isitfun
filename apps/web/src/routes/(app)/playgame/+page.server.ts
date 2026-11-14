import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ url, locals, cookies }) => {
	const projectId = url.searchParams.get('projectId');
	const urlError = url.searchParams.get('error');

	if (!projectId) {
		return { notFound: true, projectId: '', projectName: '', urlError: null };
	}

	const res = await locals.api.v1.projects[':id'].public.$get({
		param: { id: projectId }
	});

	if (!res.ok) {
		return { notFound: true, projectId, projectName: '', urlError: null };
	}

	const project = await res.json();

	if (!project.hasActiveKeys) {
		throw redirect(302, `/play/${projectId}`);
	}

	const keyCookie = cookies.get(`play_key_${projectId}`);
	if (keyCookie && !urlError) {
		const verifyRes = await locals.api.v1.projects[':id']['verify-key'].$post({
			param: { id: projectId },
			json: { password: keyCookie }
		});
		if (verifyRes.ok) {
			throw redirect(302, `/play/${projectId}?key=${encodeURIComponent(keyCookie)}`);
		}
	}

	let errorMessage: string | null = null;
	if (urlError === 'limit_exceeded') {
		errorMessage = 'This playtest access key has reached its maximum playtester limit.';
	} else if (urlError === 'expired') {
		errorMessage = 'This playtest access key has expired.';
	} else if (urlError === 'inactive') {
		errorMessage = 'This playtest access key is currently deactivated.';
	}

	return {
		projectName: project.name,
		projectId: project.id,
		urlError: errorMessage
	};
};

export const actions: Actions = {
	verify: async ({ request, locals, cookies }) => {
		const formData = await request.formData();
		const projectId = formData.get('projectId') as string;
		const keyInput = (
			(formData.get('key') as string) ||
			(formData.get('password') as string) ||
			''
		).trim();

		if (!projectId || !keyInput) {
			return fail(400, { missing: true });
		}

		const res = await locals.api.v1.projects[':id']['verify-key'].$post({
			param: { id: projectId },
			json: { password: keyInput }
		});

		if (!res.ok) {
			const data = (await res.json().catch(() => ({}))) as {
				reason?: string;
				error?: string;
			};
			if (res.status === 404) {
				return fail(404, { error: 'Project not found' });
			}
			if (data.reason === 'limit_exceeded') {
				return fail(400, {
					error: 'This access key has reached its playtester capacity limit.'
				});
			} else if (data.reason === 'expired') {
				return fail(400, { error: 'This access key has expired.' });
			} else if (data.reason === 'inactive') {
				return fail(400, { error: 'Access key is inactive or invalid.' });
			} else {
				return fail(400, { incorrect: true });
			}
		}

		const data = (await res.json()) as {
			valid: boolean;
			isKey?: boolean;
			key?: string;
		};

		if (data.valid && data.key) {
			cookies.set(`play_key_${projectId}`, data.key, {
				path: `/play/${projectId}`,
				maxAge: 60 * 60 * 24 * 7, // 7 days
				sameSite: 'lax',
				httpOnly: true,
				secure: true
			});
			throw redirect(302, `/play/${projectId}?key=${encodeURIComponent(data.key)}`);
		}

		return fail(400, { incorrect: true });
	}
};
