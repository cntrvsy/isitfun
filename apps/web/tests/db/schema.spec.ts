import { describe, it, expect } from 'vitest';
import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { telemetrySessions, playtestPins } from '@isitfun/db';

describe('Database Schema Composite Indexes', () => {
	it('should define a composite index (projectId, createdAt) on telemetrySessions', () => {
		const config = getTableConfig(telemetrySessions);
		const indexNames = config.indexes.map((idx) => idx.config.name);
		expect(indexNames).toContain('telemetry_sessions_projectId_createdAt_idx');

		const compositeIndex = config.indexes.find(
			(idx) => idx.config.name === 'telemetry_sessions_projectId_createdAt_idx'
		);
		expect(compositeIndex).toBeDefined();

		const columnNames = compositeIndex?.config.columns.map((col) => (col as { name: string }).name);
		expect(columnNames).toEqual(['project_id', 'created_at']);
	});

	it('should define indexes (projectId, createdAt) and (gameBuildId) on playtestPins', () => {
		const config = getTableConfig(playtestPins);
		const indexNames = config.indexes.map((idx) => idx.config.name);
		expect(indexNames).toContain('playtest_pins_projectId_createdAt_idx');
		expect(indexNames).toContain('playtest_pins_buildId_idx');

		const compositeIndex = config.indexes.find(
			(idx) => idx.config.name === 'playtest_pins_projectId_createdAt_idx'
		);
		const columnNames = compositeIndex?.config.columns.map((col) => (col as { name: string }).name);
		expect(columnNames).toEqual(['project_id', 'created_at']);
	});
});
