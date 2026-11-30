import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createExpressMiddleware } from '@trpc/server/adapters/express';
import { appRouter } from './routers.js';
import { createContext } from './context.js';
import { sessions, LOCAL_USER_ID, sessionTokenFromCookie } from './session.js';
import { saveDesign } from './store.js';
import type { Design, Pose, Style } from '../shared/types.js';
import { initDatabase } from './db.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));
await mkdir(uploadDir, { recursive: true });
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use('/trpc', createExpressMiddleware({ router: appRouter, createContext }));

function requireSession(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = req.header('x-modella-session') || sessionTokenFromCookie(req.header('cookie'));
  if (!sessions.has(token)) return res.status(401).json({ error: 'انتهت الجلسة. سجّل الدخول من جديد.' });
  (req as express.Request & { modellaUserId?: string }).modellaUserId = sessions.get(token);
  next();
}

// Private image delivery: uploaded garments are never exposed as a public static directory.
app.get('/uploads/:filename', (req, res) => {
  const token = req.header('x-modella-session') || sessionTokenFromCookie(req.header('cookie'));
  if (!sessions.has(token)) return res.status(401).json({ error: 'يلزم تسجيل الدخول لعرض هذه الصورة.' });
  const filename = path.basename(req.params.filename);
  if (filename !== req.params.filename || !/^[a-f0-9-]+\.(jpg|jpeg|png|webp)$/i.test(filename)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'private, no-store');
  return res.sendFile(path.join(uploadDir, filename), (error) => {
    if (error && !res.headersSent) res.status(404).end();
  });
});

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDir),
    filename: (_req, file, callback) => {
      const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
      callback(null, `${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 12 * 1024 * 1024, files: 2 },
  fileFilter: (_req, file, callback) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    callback(allowed.includes(file.mimetype) ? null : new Error('نوع الصورة غير مدعوم. استخدم JPG أو PNG أو WebP.'), allowed.includes(file.mimetype));
  },
});

app.post('/api/upload', requireSession, upload.fields([{ name: 'garment', maxCount: 1 }, { name: 'person', maxCount: 1 }]), async (req, res) => {
  try {
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const garmentFile = files?.garment?.[0];
    const personFile = files?.person?.[0];
    if (!garmentFile) return res.status(400).json({ error: 'اختر صورة القطعة أولاً.' });
    if (!personFile) return res.status(400).json({ error: 'أضف صورة الشخص/العارضة لإجراء تجربة الملابس.' });
    const body = req.body as Record<string, string>;
    const allowedPoses: Pose[] = ['front', 'walk', 'side', 'selfie'];
    const allowedStyles: Style[] = ['clean', 'editorial', 'street'];
    const pose = allowedPoses.includes(body.pose as Pose) ? body.pose as Pose : 'front';
    const style = allowedStyles.includes(body.style as Style) ? body.style as Style : 'editorial';
    const design: Design = {
      id: randomUUID(), userId: (req as express.Request & { modellaUserId?: string }).modellaUserId || LOCAL_USER_ID,
      garmentName: garmentFile.originalname, originalImage: `/uploads/${garmentFile.filename}`, personImage: `/uploads/${personFile.filename}`, category: (['tops','bottoms','one-pieces'].includes(body.category) ? body.category : 'tops') as 'tops' | 'bottoms' | 'one-pieces',
      modelId: body.modelId || 'model-01', pose, style,
      provider: process.env.IMAGE_PROVIDER || 'hf-space', status: 'uploaded', createdAt: new Date().toISOString(),
    };
    await saveDesign(design);
    return res.json({ design });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'تعذر حفظ الصورة.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'modella-api', providerCredentialsPresent: Boolean(process.env.IMAGE_PROVIDER_URL && process.env.IMAGE_PROVIDER_KEY), generationReady: true }));

const webRoot = path.resolve(process.cwd(), 'dist');
app.use(express.static(webRoot));
app.get('*', (_req, res, next) => {
  res.sendFile(path.join(webRoot, 'index.html'), (error) => { if (error) next(); });
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = error instanceof Error ? error.message : 'حدث خطأ غير متوقع.';
  res.status(400).json({ error: message });
});

if (process.env.NODE_ENV === 'production') {
  if (!process.env.APP_PASSWORD || process.env.APP_PASSWORD.length < 16) {
    throw new Error('APP_PASSWORD must be set to at least 16 characters before production startup.');
  }
}

await initDatabase();

app.listen(port, '0.0.0.0', () => {
  console.log(`Modella API ready on http://localhost:${port}`);
  if (process.env.NODE_ENV !== 'production' && !process.env.APP_PASSWORD) console.warn('Development login password: modella-demo. Set APP_PASSWORD before deployment.');
});
