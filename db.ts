import mysql, { type Pool } from 'mysql2/promise';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import { schema } from './schema.js';

export type ModellaDatabase = MySql2Database<typeof schema>;
let database: ModellaDatabase | null = null;
let pool: Pool | null = null;

export async function initDatabase() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.log('Using local JSON storage. Set DATABASE_URL to enable MySQL.');
    return;
  }
  pool = mysql.createPool(url);
  await pool.query(`CREATE TABLE IF NOT EXISTS designs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL,
    garment_name VARCHAR(255) NOT NULL,
    original_image TEXT NOT NULL,
    person_image TEXT NULL,
    category VARCHAR(16) NULL,
    result_image TEXT NULL,
    model_id VARCHAR(64) NOT NULL,
    pose VARCHAR(16) NOT NULL,
    style VARCHAR(16) NOT NULL,
    provider VARCHAR(64) NOT NULL,
    status VARCHAR(16) NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    INDEX idx_designs_user_created (user_id, created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  // Backward-compatible columns for installations created by earlier Modella builds.
  for (const sql of [
    'ALTER TABLE designs ADD COLUMN person_image TEXT NULL',
    'ALTER TABLE designs ADD COLUMN category VARCHAR(16) NULL',
  ]) { try { await pool.query(sql); } catch (error) { if (!(error as { code?: string }).code?.includes('ER_DUP_FIELDNAME')) throw error; } }
  await pool.query(`CREATE TABLE IF NOT EXISTS model_templates (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL,
    name VARCHAR(120) NOT NULL,
    image_url TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_models_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  database = drizzle(pool, { schema, mode: 'default' });
  console.log('MySQL database connected.');
}

export function getDatabase() { return database; }

export async function closeDatabase() {
  if (pool) await pool.end();
}
