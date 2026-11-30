import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { desc, eq, and } from 'drizzle-orm';
import type { Design } from '../shared/types.js';
import { designs as designTable } from './schema.js';
import { getDatabase } from './db.js';

const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const dataFile = path.join(dataDir, 'designs.json');

async function ensureStore() {
  await mkdir(dataDir, { recursive: true });
  try { await readFile(dataFile, 'utf8'); }
  catch { await writeFile(dataFile, '[]', 'utf8'); }
}

export async function listDesigns(userId: string): Promise<Design[]> {
  const db = getDatabase();
  if (db) {
    const rows = await db.select().from(designTable).where(eq(designTable.userId, userId)).orderBy(desc(designTable.createdAt));
    return rows as Design[];
  }
  await ensureStore();
  const rows = JSON.parse(await readFile(dataFile, 'utf8')) as Design[];
  return rows.filter((row) => row.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveDesign(design: Design): Promise<Design> {
  const db = getDatabase();
  if (db) {
    await db.insert(designTable).values({ ...design, resultImage: design.resultImage ?? null });
    return design;
  }
  await ensureStore();
  const rows = JSON.parse(await readFile(dataFile, 'utf8')) as Design[];
  rows.unshift(design);
  await writeFile(dataFile, JSON.stringify(rows, null, 2), 'utf8');
  return design;
}

export async function updateDesign(id: string, userId: string, update: Partial<Design>) {
  const db = getDatabase();
  if (db) {
    await db.update(designTable).set(update).where(and(eq(designTable.id, id), eq(designTable.userId, userId)));
    return (await listDesigns(userId)).find((item) => item.id === id) || null;
  }
  await ensureStore();
  const rows = JSON.parse(await readFile(dataFile, 'utf8')) as Design[];
  const index = rows.findIndex((row) => row.id === id && row.userId === userId);
  if (index === -1) return null;
  rows[index] = { ...rows[index], ...update };
  await writeFile(dataFile, JSON.stringify(rows, null, 2), 'utf8');
  return rows[index];
}
