import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const IMAGES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const FILES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

// بنطلع «رابط رفع موقّع» والمتصفح يرفع الملف بنفسه للمخزن مباشرة.
// السبب: سيرفر الموقع بيقبل طلبات صغيرة بس (~4.5 ميجا)، فمنيو PDF كبير
// كان بيترفض قبل ما يوصل. بالطريقة دي الحجم مفتوح وبيتحكم فيه المخزن.
export async function POST(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);

  const parsed = z.object({
    place: z.string().uuid(),
    kind: z.enum(['item', 'file']),
    type: z.string().max(60),
    ext: z.string().max(6).optional(),
  }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'بيانات غير صحيحة'}, 400);

  const allowed = parsed.data.kind === 'file' ? FILES : IMAGES;
  if (!allowed.has(parsed.data.type)) return accountResponse({error: 'نوع الملف غير مسموح'}, 415);

  const client = liveClient(session.token);
  try {
    const {data, error} = await client.rpc('yn_manageable_places');
    if (error) return accountResponse({error: 'تعذّر التحقق من المكان'}, 403, session.updates);
    const list = Array.isArray(data) ? data as {id: string}[] : [];
    if (!list.some((p) => p.id === parsed.data.place)) return accountResponse({error: 'المكان ده مش بتاعك'}, 403, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر التحقق من المكان'}, 503, session.updates);
  }

  const ext = parsed.data.type === 'application/pdf' ? 'pdf' : parsed.data.type === 'image/png' ? 'png' : parsed.data.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${session.userId}/${parsed.data.place}/${parsed.data.kind}-${Date.now()}.${ext}`;
  try {
    const signed = await client.storage.from('place-media').createSignedUploadUrl(path);
    if (signed.error || !signed.data) return accountResponse({error: 'تعذّر تجهيز الرفع'}, 502, session.updates);
    const pub = client.storage.from('place-media').getPublicUrl(path);
    return accountResponse({uploadUrl: signed.data.signedUrl, token: signed.data.token, path, url: pub.data.publicUrl}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تجهيز الرفع'}, 503, session.updates);
  }
}
