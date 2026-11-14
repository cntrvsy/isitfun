import { redirect, fail } from '@sveltejs/kit';
import * as v from 'valibot';
import { UpdateProfileSchema } from '@isitfun/shared';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.session || !locals.user) {
		redirect(302, '/auth?callbackURL=/portal/profile');
	}

	const res = await locals.api.v1.profile.$get();
	const data = res.ok
		? ((await res.json()) as {
				profile: { firstName: string; lastName: string; organizationName: string | null } | null;
				personalOrgName?: string | null;
			})
		: { profile: null, personalOrgName: null };

	return {
		user: locals.user,
		profile: data.profile || null,
		personalOrgName: data.personalOrgName || null
	};
};

export const actions: Actions = {
	updateProfile: async ({ request, locals }) => {
		if (!locals.session || !locals.user) {
			redirect(302, '/auth?callbackURL=/portal/profile');
		}

		const formData = await request.formData();
		const raw = {
			firstName: String(formData.get('firstName') || '').trim(),
			lastName: String(formData.get('lastName') || '').trim(),
			organizationName: String(formData.get('organizationName') || '').trim() || undefined
		};

		const parsed = v.safeParse(UpdateProfileSchema, raw);
		if (!parsed.success) {
			return fail(400, {
				error: parsed.issues[0]?.message || 'Please check your profile inputs.'
			});
		}

		const res = await locals.api.v1.profile.$patch({
			json: parsed.output
		});

		if (!res.ok) {
			const err = (await res.json().catch(() => ({}))) as { error?: string };
			return fail(res.status || 400, {
				error: err.error || 'Failed to update profile'
			});
		}

		return { success: true };
	}
};
