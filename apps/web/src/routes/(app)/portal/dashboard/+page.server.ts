import { fail, redirect } from '@sveltejs/kit';
import * as v from 'valibot';
import { CreateProjectSchema } from '@isitfun/shared';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const session = locals.session;
	if (!session || !locals.user) {
		throw redirect(302, '/auth?callbackURL=/portal/dashboard');
	}

	const res = await locals.api.v1.dashboard.$get();
	if (!res.ok) {
		return {
			projects: [],
			user: locals.user
		};
	}

	const data = await res.json();
	return {
		projects: data.projects || [],
		user: locals.user
	};
};

export const actions: Actions = {
	createProject: async ({ request, locals }) => {
		if (!locals.session || !locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}

		const formData = await request.formData();
		const name = String(formData.get('name') || '').trim();
		const accessMode = formData.get('accessMode') === 'public' ? 'public' : 'key_gated';

		const parsed = v.safeParse(CreateProjectSchema, { name, accessMode });
		if (!parsed.success) {
			return fail(400, { error: parsed.issues[0]?.message || 'Project name is required' });
		}

		const res = await locals.api.v1.projects.$post({
			json: { name: parsed.output.name, accessMode: parsed.output.accessMode }
		});

		if (!res.ok) {
			const body = (await res.json().catch(() => ({}))) as { error?: string };
			return fail(res.status || 400, { error: body.error || 'Failed to create project' });
		}

		const json = await res.json();
		throw redirect(303, `/portal/projects/${json.projectId}?tab=builds`);
	},

	deleteProject: async ({ request, locals }) => {
		if (!locals.session || !locals.user) {
			return fail(401, { error: 'Unauthorized' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') || '').trim();
		if (!id) {
			return fail(400, { error: 'Project ID is required' });
		}

		const res = await locals.api.v1.projects[':id'].$delete({
			param: { id }
		});

		if (!res.ok) {
			const body = (await res.json().catch(() => ({}))) as { error?: string };
			return fail(res.status || 400, { error: body.error || 'Failed to delete project' });
		}

		return { success: true };
	}
};
