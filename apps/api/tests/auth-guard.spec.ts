import { describe, it, expect } from 'vitest';
import { AuthGuardError, requireProjectAccess } from '../src/lib/auth-guard';
import { schema } from '@isitfun/db';

describe('Solo Playtest Lab Auth Guard', () => {
	const mockProject = {
		id: 'proj_123',
		userId: 'user_owner',
		name: 'Epic Platformer',
		createdAt: new Date()
	};

	const createMockDb = (projectRecord: typeof mockProject | null) =>
		({
			select: () => ({
				from: (table: unknown) => ({
					where: () => ({
						get: async () => (table === schema.projects ? projectRecord : null)
					})
				})
			})
		}) as any;

	it('grants global admin access unconditionally', async () => {
		const db = createMockDb(mockProject);
		const result = await requireProjectAccess(db, 'proj_123', {
			id: 'admin_user',
			role: 'admin'
		});
		expect(result.project.id).toBe('proj_123');
	});

	it('grants owner access when userId matches project.userId', async () => {
		const db = createMockDb(mockProject);
		const result = await requireProjectAccess(db, 'proj_123', { id: 'user_owner' });
		expect(result.project.id).toBe('proj_123');
	});

	it('grants access to personal demo project', async () => {
		const db = createMockDb(mockProject);
		const result = await requireProjectAccess(db, 'demo_user_1', { id: 'user_1' });
		expect(result.project.id).toBe('proj_123');
	});

	it('throws 403 Forbidden for another user', async () => {
		const db = createMockDb(mockProject);
		await expect(
			requireProjectAccess(db, 'proj_123', { id: 'stranger_user' })
		).rejects.toThrow(AuthGuardError);
	});

	it('throws 404 Not Found when project does not exist', async () => {
		const db = createMockDb(null);
		await expect(
			requireProjectAccess(db, 'missing_proj', { id: 'user_owner' })
		).rejects.toThrow(AuthGuardError);
	});
});
