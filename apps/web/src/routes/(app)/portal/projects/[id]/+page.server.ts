import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

async function readApiError(res: { json(): Promise<unknown> }, fallback: string): Promise<string> {
	const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
	return body.error || body.message || fallback;
}

export const load: PageServerLoad = async ({ locals, params, url }) => {
	if (!locals.session || !locals.user) {
		redirect(302, `/auth?callbackURL=${encodeURIComponent(url.pathname + url.search)}`);
	}

	const [projectRes, orgsRes] = await Promise.all([
		locals.api.v1.projects[':id'].$get({ param: { id: params.id } }),
		locals.api.v1.orgs.$get()
	]);

	if (!projectRes.ok) {
		const msg = await readApiError(projectRes, 'Failed to load project');
		error(projectRes.status === 404 ? 404 : projectRes.status || 500, msg);
	}

	const projectData = await projectRes.json();
	const orgsData = orgsRes.ok ? await orgsRes.json() : { organizations: [] };

	return {
		...projectData,
		organizations: orgsData.organizations || [],
		origin: url.origin,
		user: locals.user
	};
};

export const actions: Actions = {
	toggleAccessMode: async ({ request, locals, params }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const formData = await request.formData();
		const requireKey = String(formData.get('requireKey') ?? 'true') === 'true';

		const res = await locals.api.v1.projects[':id']['access-mode'].$post({
			param: { id: params.id },
			json: { requireKey }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'toggleAccessMode',
				error: await readApiError(res, 'Failed to update access mode')
			});
		}

		return { success: true, action: 'toggleAccessMode', requireKey };
	},

	createKey: async ({ request, locals, params }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const formData = await request.formData();
		const name = String(formData.get('name') || '').trim();
		const rawMaxUses = String(formData.get('maxUses') || '').trim();
		const rawExpiresAt = String(formData.get('expiresAt') || '').trim();

		if (!name) {
			return fail(400, { action: 'createKey', error: 'Key name is required.' });
		}

		let maxUses: number | undefined = undefined;
		if (rawMaxUses) {
			const parsed = Number(rawMaxUses);
			if (!Number.isInteger(parsed) || parsed < 1) {
				return fail(400, { action: 'createKey', error: 'Max uses must be a positive whole number.' });
			}
			maxUses = parsed;
		}

		let expiresAt: string | undefined = undefined;
		if (rawExpiresAt) {
			const date = new Date(rawExpiresAt);
			if (Number.isNaN(date.getTime())) {
				return fail(400, { action: 'createKey', error: 'Expiration date is invalid.' });
			}
			expiresAt = date.toISOString();
		}

		const res = await locals.api.v1.projects[':id'].keys.$post({
			param: { id: params.id },
			json: { name, maxUses, expiresAt }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'createKey',
				error: await readApiError(res, 'Failed to create access key')
			});
		}

		const json = await res.json();
		return { success: true, action: 'createKey', key: json.key };
	},

	toggleKey: async ({ request, locals }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const formData = await request.formData();
		const keyId = String(formData.get('keyId') || '').trim();
		const isActive = String(formData.get('isActive') ?? 'false') === 'true';

		if (!keyId) {
			return fail(400, { action: 'toggleKey', error: 'Key ID is required.' });
		}

		const res = await locals.api.v1.projects.keys[':keyId'].$patch({
			param: { keyId },
			json: { isActive }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'toggleKey',
				error: await readApiError(res, 'Failed to update access key')
			});
		}

		return { success: true, action: 'toggleKey' };
	},

	deleteKey: async ({ request, locals }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const formData = await request.formData();
		const keyId = String(formData.get('keyId') || '').trim();

		if (!keyId) {
			return fail(400, { action: 'deleteKey', error: 'Key ID is required.' });
		}

		const res = await locals.api.v1.projects.keys[':keyId'].$delete({
			param: { keyId }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'deleteKey',
				error: await readApiError(res, 'Failed to delete access key')
			});
		}

		return { success: true, action: 'deleteKey' };
	},

	rollbackBuild: async ({ request, locals, params }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const formData = await request.formData();
		const buildId = String(formData.get('buildId') || '').trim();
		const totalSizeBytes = Number(formData.get('totalSizeBytes') || 0);

		if (!buildId) {
			return fail(400, { action: 'rollbackBuild', error: 'Build ID is required.' });
		}

		const res = await locals.api.v1.projects[':id'].builds[':buildId'].publish.$post({
			param: { id: params.id, buildId },
			json: { totalSizeBytes: Number.isFinite(totalSizeBytes) && totalSizeBytes >= 0 ? totalSizeBytes : 0 }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'rollbackBuild',
				error: await readApiError(res, 'Failed to publish build')
			});
		}

		return { success: true, action: 'rollbackBuild' };
	},

	deleteSession: async ({ request, locals, params }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const formData = await request.formData();
		const sessionId = String(formData.get('sessionId') || '').trim();

		if (!sessionId) {
			return fail(400, { action: 'deleteSession', error: 'Session ID is required.' });
		}

		const res = await locals.api.v1.projects[':id'].sessions[':sessionId'].$delete({
			param: { id: params.id, sessionId }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'deleteSession',
				error: await readApiError(res, 'Failed to delete session')
			});
		}

		return { success: true, action: 'deleteSession' };
	},

	updateProject: async ({ request, locals, params }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const formData = await request.formData();
		const name = String(formData.get('name') || '').trim();

		if (!name) {
			return fail(400, { action: 'updateProject', error: 'Project name cannot be empty.' });
		}

		const res = await locals.api.v1.projects[':id'].$patch({
			param: { id: params.id },
			json: { name }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'updateProject',
				error: await readApiError(res, 'Failed to rename project')
			});
		}

		return { success: true, action: 'updateProject' };
	},

	transferProject: async ({ request, locals, params }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const formData = await request.formData();
		const targetOrganizationId = String(formData.get('targetOrganizationId') || '').trim();

		if (!targetOrganizationId) {
			return fail(400, {
				action: 'transferProject',
				error: 'Target organization is required.'
			});
		}

		const res = await locals.api.v1.projects[':id'].transfer.$post({
			param: { id: params.id },
			json: { targetOrganizationId }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'transferProject',
				error: await readApiError(res, 'Failed to transfer project')
			});
		}

		return { success: true, action: 'transferProject' };
	},

	deleteProject: async ({ locals, params }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const res = await locals.api.v1.projects[':id'].$delete({
			param: { id: params.id }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'deleteProject',
				error: await readApiError(res, 'Failed to delete project')
			});
		}

		redirect(303, '/portal/dashboard');
	},

	upgradeProject: async ({ locals, params, url }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth');
		}

		const successUrl = `${url.origin}/portal/projects/${params.id}?upgrade_success=true`;
		const res = await locals.api.v1.billing.checkout.project[':id'].$post({
			param: { id: params.id },
			json: { successUrl }
		});

		if (!res.ok) {
			return fail(res.status || 400, {
				action: 'upgradeProject',
				error: await readApiError(res, 'Failed to start project upgrade')
			});
		}

		const json = (await res.json().catch(() => ({}))) as { redirectUrl?: string };
		if (json.redirectUrl) {
			return { success: true, action: 'upgradeProject', redirectUrl: json.redirectUrl };
		}

		return { success: true, action: 'upgradeProject', mockUpgraded: true };
	}
};
