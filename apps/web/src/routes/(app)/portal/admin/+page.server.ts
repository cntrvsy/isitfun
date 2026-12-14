import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const session = locals.session;
	const activeUser = locals.user;

	if (!session || !activeUser || activeUser.role !== 'admin') {
		throw redirect(302, '/auth');
	}

	const [statsRes, healthRes, killSwitchRes] = await Promise.all([
		locals.api.v1.admin.stats.$get(),
		locals.api.v1.health.$get({ query: { deep: 'true' } }),
		locals.api.v1.admin['kill-switch'].$get()
	]);

	const statsData = statsRes.ok
		? ((await statsRes.json().catch(() => null)) as {
				stats?: {
					totalProjects: number;
					totalSessions: number;
					totalLogs: number;
					totalUsers: number;
				};
				roleDistribution?: { role: string | null; count: number }[];
			} | null)
		: null;

	const healthData = (await healthRes.json().catch(() => null)) as {
		status?: 'healthy' | 'degraded';
		checks?: { db: boolean; kv: boolean; r2: boolean };
		timestamp?: number;
	} | null;

	const killSwitchData = killSwitchRes.ok
		? ((await killSwitchRes.json().catch(() => ({ disabled: false }))) as { disabled?: boolean })
		: { disabled: false };

	if (!statsRes.ok) {
		console.error('Failed to load system stats for admin:', statsRes.status);
	}

	return {
		stats: statsData?.stats || {
			totalProjects: 0,
			totalSessions: 0,
			totalLogs: 0,
			totalUsers: 0
		},
		roleDistribution: statsData?.roleDistribution || [],
		health: {
			status: healthData?.status || 'degraded',
			checks: healthData?.checks || { db: false, kv: false, r2: false },
			timestamp: healthData?.timestamp || Date.now()
		},
		killSwitchDisabled: Boolean(killSwitchData?.disabled)
	};
};

export const actions: Actions = {
	toggleKillSwitch: async ({ request, locals }) => {
		if (!locals.session || !locals.user || locals.user.role !== 'admin') {
			return fail(403, { error: 'Admin privileges required.' });
		}

		const formData = await request.formData();
		const disabled = String(formData.get('disabled') ?? 'false') === 'true';

		const res = await locals.api.v1.admin['kill-switch'].$post({
			json: { disabled }
		});

		if (!res.ok) {
			return fail(res.status || 500, { error: 'Failed to update edge kill-switch.' });
		}

		const json = (await res.json().catch(() => ({ disabled }))) as { disabled?: boolean };
		return { success: true, killSwitchDisabled: Boolean(json.disabled) };
	}
};
