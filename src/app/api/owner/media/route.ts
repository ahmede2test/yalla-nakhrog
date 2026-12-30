import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const IMAGES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const FILES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const MAX_BYTES = 20 * 1024 * 1024; // 20MB لمنيو كامل (صورة أو PDF)

// رفع صورة صنف: بنرفعها على مخزن المنصة في فولدر المستخدم نفسه،
// والمسار بيتحقق من ملكية المكان قبل الرفع (ممنوع حد يرفع في فولدر غيره).
export async function POST(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);

  let form: FormData;
  try { form = await req.formData(); } catch { return accountResponse({error: 'ملف غير صالح'}, 400); }
  const place = z.string().uuid().safeParse(form.get('place'));
  if (!place.success) return accountResponse({error: 'اختار المكان الأول'}, 400);
  const file = form.get('file');
  if (!(file instanceof File)) return accountResponse({error: 'مفيش ملف'}, 400);
  const isFile = form.get('kind') === 'file';
  const allowed = isFile ? FILES : IMAGES;
  const maxBytes = isFile ? MAX_BYTES : 6 * 1024 * 1024;
  if (!allowed.has(file.type)) return accountResponse({error: isFile ? 'الملف لازم يكون صورة أو PDF' : 'الصور المسموحة: JPG أو PNG أو WebP'}, 415);
  if (file.size > maxBytes) return accountResponse({error: `الملف كبير أوي — أقصى حجم ${Math.round(maxBytes / (1024 * 1024))} ميجا`}, 413);

  const client = liveClient(session.token);
  try {
    const {data, error} = await client.rpc('yn_manageable_places');
    if (error) return accountResponse({error: 'تعذّر التحقق من المكان'}, 403, session.updates);
    const list = Array.isArray(data) ? data as {id: string}[] : [];
    if (!list.some((p) => p.id === place.data)) return accountResponse({error: 'المكان ده مش بتاعك'}, 403, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر التحقق من المكان'}, 503, session.updates);
  }

  const ext = file.type === 'application/pdf' ? 'pdf' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${session.userId}/${place.data}/${isFile ? 'menu' : 'item'}-${Date.now()}.${ext}`;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const up = await liveClient(session.token).storage.from('place-media').upload(path, bytes, {contentType: file.type, upsert: true, cacheControl: '31536000'});
    if (up.error) return accountResponse({error: 'تعذّر رفع الصورة'}, 502, session.updates);
    const pub = liveClient(session.token).storage.from('place-media').getPublicUrl(path);
    return accountResponse({ok: true, url: pub.data.publicUrl}, 201, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر رفع الصورة'}, 503, session.updates);
  }
}
