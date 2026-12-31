import {NextRequest} from 'next/server';
import {accountClient, accountConfiguration, accountResponse} from '@/lib/server/account-session-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// دخول بجوجل: بنجهّز رابط OAuth من Supabase ونرجعه للمتصفح.
// مهم: بنستخدم عميل السيرفر بتاع الحساب (مش عميل عادي) عشان كوكي
// code-verifier بتاع PKCE يتحفظ، وإلا الرجوع من جوجل بيفشل.
export async function GET(req: NextRequest) {
  const config = accountConfiguration(req);
  if (!config) return Response.json({error: 'الخدمة غير مجهزة'}, {status: 503});
  const origin = config.origin;
  try {
    // بنطلب implicit flow: التوكن بيرجع للمتصفح في الهاش، ومش محتاجين
    // كوكي code-verifier عشان نكمّل الدخول — أبسط وأثبت مع جوجل.
    const {client, updates} = accountClient(req, config);
    const {data, error} = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${origin}/account`,
        skipBrowserRedirect: true,
        queryParams: {prompt: 'select_account', flow_type: 'implicit'},
      },
    });
    if (error || !data?.url) {
      return accountResponse({error: 'الدخول بجوجل مش مفعّل حاليًا — استخدم البريد وكلمة السر.'}, 503, updates);
    }
    return accountResponse({url: data.url}, 200, updates);
  } catch {
    return Response.json({error: 'تعذّر تجهيز الدخول بجوجل'}, {status: 503});
  }
}
