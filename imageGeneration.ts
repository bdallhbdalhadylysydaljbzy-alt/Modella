import type { Design } from '../shared/types.js';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const SPACE = process.env.HF_VTON_SPACE || 'https://fashn-ai-fashn-vton-1-5.hf.space';
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'));

function filePathFromPrivateUrl(url?: string | null) {
  if (!url || !url.startsWith('/uploads/')) throw new Error('يلزم صورة الشخص وصورة القطعة لإجراء التجربة.');
  const filename = path.basename(url);
  return path.join(UPLOAD_DIR, filename);
}

async function uploadToSpace(filePath: string, filename: string, mimeType: string) {
  const bytes = await readFile(filePath);
  const form = new FormData();
  form.append('files', new Blob([bytes], { type: mimeType }), filename);
  const headers: Record<string, string> = {};
  if (process.env.HF_TOKEN) headers.authorization = `Bearer ${process.env.HF_TOKEN}`;
  const response = await fetch(`${SPACE}/gradio_api/upload`, { method: 'POST', body: form, headers });
  if (!response.ok) throw new Error(`تعذر رفع الصور لمحرك التجربة (${response.status}). جرّب لاحقًا.`);
  const result = await response.json() as string[];
  if (!Array.isArray(result) || !result[0]) throw new Error('لم يقبل محرك التجربة ملفات الصور.');
  return { path: result[0], url: null, orig_name: filename, mime_type: mimeType, meta: { _type: 'gradio.FileData' } };
}

async function getGradioResult(eventId: string) {
  const response = await fetch(`${SPACE}/gradio_api/call/try_on/${eventId}`, { headers: { accept: 'text/event-stream', ...(process.env.HF_TOKEN ? { authorization: `Bearer ${process.env.HF_TOKEN}` } : {}) } });
  if (!response.ok) throw new Error(`محرك الصور لم يُكمل الطلب (${response.status}).`);
  const stream = await response.text();
  const dataLines = stream.split(/\r?\n/).filter(line => line.startsWith('data:'));
  const lastData = dataLines.at(-1)?.slice(5).trim();
  if (!lastData) throw new Error('لم يرجع محرك الصور نتيجة.');
  const parsed = JSON.parse(lastData) as any;
  if (Array.isArray(parsed) && parsed[0]) return parsed[0];
  throw new Error('نتيجة محرك الصور غير معروفة.');
}

export async function generateFashionImage(design: Design): Promise<{ resultImage: string }> {
  if (process.env.IMAGE_PROVIDER && process.env.IMAGE_PROVIDER !== 'hf-space') {
    throw new Error('المزود الحالي غير مدعوم في هذه الحزمة. اختر IMAGE_PROVIDER=hf-space.');
  }
  if (!design.personImage) throw new Error('أضف صورة الشخص/العارضة أولًا؛ اختيار العارضة في الواجهة حاليًا مجرد شكل توضيحي.');
  const personPath = filePathFromPrivateUrl(design.personImage);
  const garmentPath = filePathFromPrivateUrl(design.originalImage);
  const mimeFromPath = (file: string) => file.toLowerCase().endsWith('.png') ? 'image/png' : file.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const personUpload = await uploadToSpace(personPath, path.basename(personPath), mimeFromPath(personPath));
  const garmentUpload = await uploadToSpace(garmentPath, path.basename(garmentPath), mimeFromPath(garmentPath));
  const payload = {
    data: [personUpload, garmentUpload, design.category || 'tops', 'flat-lay', 30, 1.5, 42, true],
  };
  const response = await fetch(`${SPACE}/gradio_api/call/try_on`, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(process.env.HF_TOKEN ? { authorization: `Bearer ${process.env.HF_TOKEN}` } : {}) }, body: JSON.stringify(payload),
  });
  if (!response.ok) {
    if (response.status === 429 || response.status === 503) throw new Error('محرك التوليد المجاني مزدحم الآن أو غير متاح. انتظر قليلًا ثم أعد المحاولة.');
    throw new Error(`تعذر إرسال طلب التوليد إلى المحرك (${response.status}).`);
  }
  const start = await response.json() as { event_id?: string };
  if (!start.event_id) throw new Error('لم يبدأ محرك التوليد الطلب.');
  const output = await getGradioResult(start.event_id);
  const resultUrl = typeof output === 'string' ? output : output?.url || output?.path;
  if (!resultUrl) throw new Error('لم يستلم Modella صورة الناتج.');
  const absoluteUrl = resultUrl.startsWith('http') ? resultUrl : `${SPACE}${resultUrl}`;
  const imageResponse = await fetch(absoluteUrl);
  if (!imageResponse.ok) throw new Error('تعذر تنزيل صورة الناتج من محرك التجربة.');
  const ext = imageResponse.headers.get('content-type')?.includes('png') ? '.png' : '.jpg';
  const outputName = `${randomUUID()}${ext}`;
  await writeFile(path.join(UPLOAD_DIR, outputName), Buffer.from(await imageResponse.arrayBuffer()));
  return { resultImage: `/uploads/${outputName}` };
}
