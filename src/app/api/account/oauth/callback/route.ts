import {NextRequest} from 'next/server';
import {accountClient, accountConfiguration, accountResponse} from '@/lib/server/account-session-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// رجوع جوجل: بنحوّل الكود لجلسة Supabase حقيقية (كوكي)، وبعدها نرجّع المستخدم للحساب.
export async function GET(req: NextRequest) {
  const config = accountConfiguration(req);
  if (!config) return Response.redirect(new URL('/account', req.nextUrl.origin), 303);
  const code = req.nextUrl.searchParams.get('code');
  const error = req.nextUrl.searchParams.get('error_description') || req.nextUrl.searchParams.get('error');
  if (error || !code) {
    const back = new URL('/account', req.nextUrl.origin);
    back.searchParams.set('oauth', 'error');
    return Response.redirect(back, 303);
  }
  try {
    const {client, updates} = accountClient(req, config);
    const {error: exchangeError} = await client.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      const back = new URL('/account', req.nextUrl.origin);
      back.searchParams.set('oauth', 'error');
      return accountResponse({error: 'تعذّر إكمال الدخول بجوجل'}, 400, updates);
    }
    const res = Response.redirect(new URL('/account?oauth=ok', req.nextUrl.origin), 303);
    for (const update of updates) {
      res.headers.append('set-cookie', `${update.name}=${update.value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=34560000`);
    }
    return res;
  } catch {
    const back = new URL('/account', req.nextUrl.origin);
    back.searchParams.set('oauth', 'error');
    return Response.redirect(back, 303);
  }
}
