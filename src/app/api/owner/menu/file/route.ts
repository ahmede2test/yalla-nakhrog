import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  const place = z.string().uuid().safeParse(req.nextUrl.searchParams.get('place'));
  if (!place.success) return accountResponse({error: 'اختار المكان'}, 400);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_owner_menu_file_get', {p_place: place.data});
    if (error) return accountResponse({error: 'تعذّر القراءة'}, 502, session.updates);
    return accountResponse(data ?? {url: null, kind: 'image'}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر القراءة'}, 503, session.updates);
  }
}

export async function DELETE(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  const parsed = z.object({place: z.string().uuid()}).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'بيانات غير صحيحة'}, 400);
  try {
    const {error} = await liveClient(session.token).rpc('yn_owner_menu_file', {p_place: parsed.data.place, p_url: '', p_kind: 'image'});
    if (error) return accountResponse({error: 'تعذّر المسح'}, 403, session.updates);
    return accountResponse({ok: true}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر المسح'}, 503, session.updates);
  }
}

const body = z.object({place: z.string().uuid(), url: z.string().url().max(600), kind: z.enum(['image', 'pdf'])});

// حفظ رابط المنيو الكامل (صورة أو PDF) للمكان — بيتنشر مع المكان على طول.
export async function POST(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'بيانات غير صحيحة'}, 400);
  try {
    const {error} = await liveClient(session.token).rpc('yn_owner_menu_file', {p_place: parsed.data.place, p_url: parsed.data.url, p_kind: parsed.data.kind});
    if (error) return accountResponse({error: `تعذّر حفظ المنيو: ${error.message || 'unknown'}`}, 403, session.updates);
    return accountResponse({ok: true}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر حفظ المنيو'}, 503, session.updates);
  }
}
