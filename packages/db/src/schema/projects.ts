import { relations } from 'drizzle-orm';
import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { user } from './auth';
import { gameBuilds } from './builds';
import { generateNanoID } from './utils';

export const projects = sqliteTable(
	'projects',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => generateNanoID(12)),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date())
	},
	(table) => [index('projects_userId_idx').on(table.userId)]
);

export const projectAccessKeys = sqliteTable(
	'project_access_keys',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		projectId: text('project_id')
			.notNull()
			.references(() => projects.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		code: text('code').notNull().unique(),
		maxUses: integer('max_uses').default(100),
		usedCount: integer('used_count').notNull().default(0),
		expiresAt: integer('expires_at', { mode: 'timestamp' }),
		isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
		createdAt: integer('created_at', { mode: 'timestamp' })
			.notNull()
			.$defaultFn(() => new Date())
	},
	(table) => [
		index('proj_keys_projectId_idx').on(table.projectId),
		index('proj_keys_code_idx').on(table.code)
	]
);

export const projectsRelations = relations(projects, ({ one, many }) => ({
	user: one(user, {
		fields: [projects.userId],
		references: [user.id]
	}),
	accessKeys: many(projectAccessKeys),
	builds: many(gameBuilds)
}));

export const projectAccessKeysRelations = relations(projectAccessKeys, ({ one }) => ({
	project: one(projects, {
		fields: [projectAccessKeys.projectId],
		references: [projects.id]
	})
}));
