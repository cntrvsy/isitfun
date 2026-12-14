import * as v from 'valibot';

export type UserRole = 'game_developer' | 'admin';
export type FeedbackSentiment = 'fun' | 'neutral' | 'unfun';
export type PinCategory = 'bug' | 'confusing' | 'fun' | 'idea';

export const BETA_LIMITS = {
	maxUploadMb: 250,
	maxKeyUsesDefault: 100,
	retentionDays: 30
} as const;

export * from './crypto';

export const TelemetryLogSchema = v.object({
	event: v.string(),
	data: v.unknown(),
	timestamp: v.optional(v.number())
});

export const TelemetryPayloadSchema = v.object({
	projectId: v.string(),
	sessionId: v.string(),
	sessionToken: v.optional(v.string()),
	logs: v.array(TelemetryLogSchema),
	hasCrashed: v.optional(v.boolean()),
	isExiting: v.optional(v.boolean()),
	deviceHash: v.string(),
	browserInfo: v.optional(v.string()),
	gameBuildId: v.optional(v.string()),
	avgFps: v.optional(v.nullable(v.number())),
	minFps: v.optional(v.nullable(v.number())),
	deviceSpecs: v.optional(
		v.nullable(
			v.object({
				hardwareConcurrency: v.optional(v.nullable(v.number())),
				deviceMemory: v.optional(v.nullable(v.number())),
				screenResolution: v.optional(v.string()),
				gpuRenderer: v.optional(v.nullable(v.string()))
			})
		)
	),
	feedback: v.optional(
		v.nullable(
			v.object({
				sentiment: v.optional(v.picklist(['fun', 'neutral', 'unfun'])),
				comment: v.optional(v.string())
			})
		)
	)
});

export const CreatePinMetadataSchema = v.object({
	projectId: v.pipe(v.string(), v.nonEmpty()),
	sessionId: v.pipe(v.string(), v.nonEmpty()),
	sessionToken: v.optional(v.string()),
	gameBuildId: v.optional(v.nullable(v.string())),
	category: v.picklist(['bug', 'confusing', 'fun', 'idea']),
	elapsedSec: v.pipe(v.number(), v.integer(), v.minValue(0)),
	fps: v.optional(v.nullable(v.number())),
	note: v.optional(v.nullable(v.string())),
	recentLogs: v.optional(v.array(TelemetryLogSchema)),
	browserInfo: v.optional(v.nullable(v.string())),
	gpuRenderer: v.optional(v.nullable(v.string()))
});

export type TelemetryPayload = v.InferOutput<typeof TelemetryPayloadSchema>;
export type TelemetryLog = v.InferOutput<typeof TelemetryLogSchema>;
export type CreatePinMetadataInput = v.InferOutput<typeof CreatePinMetadataSchema>;

export interface ValidateKeyResult<T = unknown> {
	valid: boolean;
	reason?: 'not_found' | 'inactive' | 'expired' | 'limit_exceeded';
	key?: T;
}

export function validateAccessKey<
	T extends {
		isActive: boolean;
		expiresAt?: Date | null;
		maxUses: number | null;
		usedCount: number;
	}
>(keyRecord: T | null | undefined): ValidateKeyResult<T> {
	if (!keyRecord) {
		return { valid: false, reason: 'not_found' };
	}
	if (!keyRecord.isActive) {
		return { valid: false, reason: 'inactive', key: keyRecord };
	}
	if (keyRecord.expiresAt && new Date(keyRecord.expiresAt).getTime() < Date.now()) {
		return { valid: false, reason: 'expired', key: keyRecord };
	}
	if (keyRecord.maxUses !== null && keyRecord.usedCount >= keyRecord.maxUses) {
		return { valid: false, reason: 'limit_exceeded', key: keyRecord };
	}
	return { valid: true, key: keyRecord };
}

export const CreateProjectSchema = v.object({
	name: v.pipe(v.string(), v.nonEmpty('Project name is required')),
	accessMode: v.optional(v.picklist(['key_gated', 'public']), 'key_gated')
});

export const UpdateProjectSchema = v.object({
	name: v.optional(v.pipe(v.string(), v.nonEmpty('Project name is required')))
});

export const CreateAccessKeySchema = v.object({
	name: v.pipe(v.string(), v.nonEmpty('Key name is required')),
	maxUses: v.optional(v.nullable(v.number())),
	expiresAt: v.optional(v.nullable(v.string()))
});

export const InitBuildSchema = v.object({
	versionString: v.optional(v.string(), '1.0.0')
});

export const PublishBuildSchema = v.object({
	totalSizeBytes: v.optional(v.number(), 0)
});

export type CreateProjectInput = v.InferOutput<typeof CreateProjectSchema>;
export type UpdateProjectInput = v.InferOutput<typeof UpdateProjectSchema>;
export type CreateAccessKeyInput = v.InferOutput<typeof CreateAccessKeySchema>;
export type InitBuildInput = v.InferOutput<typeof InitBuildSchema>;
export type PublishBuildInput = v.InferOutput<typeof PublishBuildSchema>;
