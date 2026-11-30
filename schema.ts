import { mysqlTable, varchar, text, timestamp } from 'drizzle-orm/mysql-core';

export const designs = mysqlTable('designs', {
  id: varchar('id', { length: 36 }).primaryKey(),
  userId: varchar('user_id', { length: 128 }).notNull(),
  garmentName: varchar('garment_name', { length: 255 }).notNull(),
  originalImage: text('original_image').notNull(),
  personImage: text('person_image'),
  category: varchar('category', { length: 16 }),
  resultImage: text('result_image'),
  modelId: varchar('model_id', { length: 64 }).notNull(),
  pose: varchar('pose', { length: 16 }).notNull(),
  style: varchar('style', { length: 16 }).notNull(),
  provider: varchar('provider', { length: 64 }).notNull(),
  status: varchar('status', { length: 16 }).notNull(),
  createdAt: varchar('created_at', { length: 40 }).notNull(),
});

export const modelTemplates = mysqlTable('model_templates', {
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: varchar('user_id', { length: 128 }).notNull(),
  name: varchar('name', { length: 120 }).notNull(),
  imageUrl: text('image_url').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const schema = { designs, modelTemplates };
