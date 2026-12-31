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
    // الكود بيرجع على /account?code=... والكوكي بتاع PKCE بيتحفظ هنا،
    // وبعدين بنحوّل الكود لجلسة من /api/account/oauth/callback.
    const {client, updates} = accountClient(req, config);
    const {data, error} = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${origin}/account`,
        skipBrowserRedirect: true,
        queryParams: {prompt: 'select_account'},
      },
    });
    if (error || !data?.url) {
      return accountResponse({error: 'الدخول بجوجل مش مفعّل حاليًا — استخدم البريد وكلمة السر.'}, 503, updates);
    }
    const res=accountResponse({url: data.url}, 200, updates);
    // اختيار «صاحب مكان» بيتبعت مع الرجوع من جوجل ويتطبّق على أول دخول.
    if (req.nextUrl.searchParams.get('role') === 'owner') {
      res.cookies.set('yn_oauth_role','owner',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:600});
    }
    return res;
  } catch {
    return Response.json({error: 'تعذّر تجهيز الدخول بجوجل'}, {status: 503});
  }
}
