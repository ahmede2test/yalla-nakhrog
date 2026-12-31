import {NextRequest} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {accountConfiguration} from '@/lib/server/account-session-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// دخول بجوجل: بنجهّز رابط OAuth من Supabase ونرجعه للمتصفح.
// لو المزوّد مش مفعّل في Supabase، بنرجع رسالة واضحة بدل خطأ غامض.
export async function GET(req: NextRequest) {
  const config = accountConfiguration(req);
  const origin = config?.origin ?? req.nextUrl.origin;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return Response.json({error: 'الخدمة غير مجهزة'}, {status: 503});
  try {
    const client = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}});
    const {data, error} = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {redirectTo: `${origin}/api/account/oauth/callback`, skipBrowserRedirect: true, queryParams: {prompt: 'select_account'}},
    });
    if (error || !data?.url) return Response.json({error: 'الدخول بجوجل مش مفعّل حاليًا — استخدم البريد وكلمة السر.'}, {status: 503});
    return Response.json({url: data.url}, {headers: {'cache-control': 'no-store'}});
  } catch {
    return Response.json({error: 'تعذّر تجهيز الدخول بجوجل'}, {status: 503});
  }
}
