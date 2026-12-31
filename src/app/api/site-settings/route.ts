import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const {createClient} = await import('@supabase/supabase-js');
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return Response.json({}, {headers: {'cache-control': 'no-store'}});
    const c = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}});
    const {data} = await c.rpc('yn_settings_get');
    return Response.json(data ?? {}, {headers: {'cache-control': 'no-store'}});
  } catch {
    return Response.json({}, {headers: {'cache-control': 'no-store'}});
  }
}

const body = z.object({
  phone: z.string().regex(/^01[0125]\d{8}$/),
  whatsapp: z.string().regex(/^01[0125]\d{8}$/).optional(),
});

export async function POST(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'رقم غير صحيح — لازم ١١ رقم يبدأ بـ 010/011/012/015'}, 400);
  try {
    const client = liveClient(session.token);
    const a = await client.rpc('yn_settings_set', {p_key: 'site_phone', p_value: parsed.data.phone});
    if (a.error) return accountResponse({error: 'مالكش صلاحية'}, 403, session.updates);
    if (parsed.data.whatsapp) await client.rpc('yn_settings_set', {p_key: 'site_whatsapp', p_value: parsed.data.whatsapp});
    return accountResponse({ok: true}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر الحفظ'}, 503, session.updates);
  }
}
