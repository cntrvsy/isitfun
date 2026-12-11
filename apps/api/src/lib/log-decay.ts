import { createD1Client, schema, lt, inArray } from '@isitfun/db';
import { BETA_LIMITS } from '@isitfun/shared';
import type { AppEnv } from '../types';

export async function runLogDecay(env: AppEnv['Bindings']): Promise<{ deletedSessions: number }> {
	const db = createD1Client(env.DB);
	const bucket = env.GAMES_BUCKET;
	const cutoff = new Date(Date.now() - BETA_LIMITS.retentionDays * 24 * 60 * 60 * 1000);
	let totalDeleted = 0;

	try {
		const expiredSessions: Array<{ id: string; projectId: string }> = await db
			.select({
				id: schema.telemetrySessions.id,
				projectId: schema.telemetrySessions.projectId
			})
			.from(schema.telemetrySessions)
			.where(lt(schema.telemetrySessions.createdAt, cutoff))
			.limit(500)
			.all();

		if (expiredSessions.length > 0) {
			const keysToDelete = expiredSessions.map(
				(s) => `games/${s.projectId}/sessions/${s.id}.json`
			);

			if (bucket) {
				try {
					await bucket.delete(keysToDelete);
				} catch (r2Err) {
					console.error('[Cron Log Decay] R2 session delete failed:', r2Err);
				}
			}

			const expiredIds = expiredSessions.map((s) => s.id);
			await db
				.delete(schema.telemetrySessions)
				.where(inArray(schema.telemetrySessions.id, expiredIds));

			totalDeleted = expiredSessions.length;
			console.log(
				`[Cron Log Decay] Pruned ${expiredSessions.length} expired sessions (>${BETA_LIMITS.retentionDays}d)`
			);
		}
	} catch (err) {
		console.error('[Cron Log Decay] Error executing retention routine:', err);
	}

	return { deletedSessions: totalDeleted };
}
