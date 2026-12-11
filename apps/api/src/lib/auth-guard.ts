import { eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { type DrizzleClient, schema } from '@isitfun/db';

export class AuthGuardError extends HTTPException {
	constructor(status: 400 | 401 | 403 | 404, message: string) {
		super(status, {
			res: new Response(JSON.stringify({ error: message }), {
				status,
				headers: { 'Content-Type': 'application/json' }
			})
		});
	}
}

export interface ProjectAccessResult {
	project: typeof schema.projects.$inferSelect;
}

export async function requireProjectAccess(
	db: DrizzleClient,
	projectId: string,
	user: { id: string; role?: string }
): Promise<ProjectAccessResult> {
	const project = await db
		.select()
		.from(schema.projects)
		.where(eq(schema.projects.id, projectId))
		.get();

	if (!project) {
		throw new AuthGuardError(404, 'Project not found');
	}

	if (
		user.role === 'admin' ||
		project.userId === user.id ||
		projectId === `demo_${user.id}` ||
		projectId === 'demo'
	) {
		return { project };
	}

	throw new AuthGuardError(403, 'Forbidden: You do not have access to this project');
}
