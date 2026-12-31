import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// إدارة الباقات: القراءة والتعديل للمدير بس (القاعدة نفسها بتتحقق كمان).
export async function GET(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة'}, 503);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_admin_plans');
    if (error) return accountResponse({error: 'مالكش صلاحية'}, 403, session.updates);
    return accountResponse(data ?? [], 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر التحميل'}, 503, session.updates);
  }
}

const body = z.object({
  place: z.string().uuid(),
  plan: z.enum(['free', 'featured', 'partner']),
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  verified: z.boolean().nullable().optional(),
  hidden: z.boolean().nullable().optional(),
});

export async function POST(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'بيانات غير صحيحة'}, 400);
  try {
    const {error} = await liveClient(session.token).rpc('yn_admin_set_plan', {
      p_place: parsed.data.place,
      p_plan: parsed.data.plan,
      p_until: parsed.data.until ?? null,
      p_verified: parsed.data.verified ?? null,
      p_hidden: parsed.data.hidden ?? null,
    });
    if (error) return accountResponse({error: error.message || 'تعذّر الحفظ'}, 403, session.updates);
    return accountResponse({ok: true}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر الحفظ'}, 503, session.updates);
  }
}
