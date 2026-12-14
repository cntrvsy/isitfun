import { createD1Client, schema, lt, inArray } from '@isitfun/db';
import { BETA_LIMITS } from '@isitfun/shared';
import type { AppEnv } from '../types';

export async function runLogDecay(
	env: AppEnv['Bindings']
): Promise<{ deletedSessions: number; deletedPins: number }> {
	const db = createD1Client(env.DB);
	const bucket = env.GAMES_BUCKET;
	const cutoff = new Date(Date.now() - BETA_LIMITS.retentionDays * 24 * 60 * 60 * 1000);
	let deletedSessions = 0;
	let deletedPins = 0;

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

			deletedSessions = expiredSessions.length;
			console.log(
				`[Cron Log Decay] Pruned ${expiredSessions.length} expired sessions (>${BETA_LIMITS.retentionDays}d)`
			);
		}
	} catch (err) {
		console.error('[Cron Log Decay] Error pruning expired sessions:', err);
	}

	try {
		const expiredPins: Array<{ id: string; screenshotR2Key: string | null }> = await db
			.select({
				id: schema.playtestPins.id,
				screenshotR2Key: schema.playtestPins.screenshotR2Key
			})
			.from(schema.playtestPins)
			.where(lt(schema.playtestPins.createdAt, cutoff))
			.limit(500)
			.all();

		if (expiredPins.length > 0) {
			const screenshotKeys = expiredPins
				.map((p) => p.screenshotR2Key)
				.filter((k): k is string => Boolean(k));

			if (bucket && screenshotKeys.length > 0) {
				try {
					await bucket.delete(screenshotKeys);
				} catch (r2Err) {
					console.error('[Cron Log Decay] R2 pin screenshot delete failed:', r2Err);
				}
			}

			const expiredPinIds = expiredPins.map((p) => p.id);
			await db
				.delete(schema.playtestPins)
				.where(inArray(schema.playtestPins.id, expiredPinIds));

			deletedPins = expiredPins.length;
			console.log(
				`[Cron Log Decay] Pruned ${expiredPins.length} expired pins (>${BETA_LIMITS.retentionDays}d)`
			);
		}
	} catch (err) {
		console.error('[Cron Log Decay] Error pruning expired pins:', err);
	}

	return { deletedSessions, deletedPins };
}
