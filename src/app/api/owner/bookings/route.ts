import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// كل طلبات الحجز/الأوردر على أماكن صاحب المكان — الأحدث الأول.
export async function GET(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_owner_bookings');
    if (error) return accountResponse({error: 'تعذّر تحميل الطلبات حاليًا.'}, 503, session.updates);
    return accountResponse({bookings: Array.isArray(data) ? data : []}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تحميل الطلبات حاليًا.'}, 503, session.updates);
  }
}

const patch = z.object({code: z.string().min(4).max(16), status: z.enum(['new', 'confirmed', 'done', 'cancelled'])}).strict();

export async function PATCH(req: NextRequest) {
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  const parsed = patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'بيانات غير صحيحة'}, 400);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_owner_booking_status', {p_code: parsed.data.code, p_status: parsed.data.status});
    if (error || data !== true) return accountResponse({error: 'مش قادرين نعدّل الطلب ده'}, 403, session.updates);
    return accountResponse({ok: true}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تحديث الطلب'}, 503, session.updates);
  }
}
