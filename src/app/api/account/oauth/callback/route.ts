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

// نفس المنطق لكن للكود اللي بيرجع على /account?code=... (PKCE flow).
export async function POST(req: NextRequest) {
  const config = accountConfiguration(req);
  if (!config) return Response.json({ok: false}, {status: 503});
  let body: {code?: string};
  try {
    body = await req.json();
  } catch {
    return Response.json({ok: false}, {status: 400});
  }
  if (!body?.code) return Response.json({ok: false}, {status: 400});
  try {
    const {client, updates} = accountClient(req, config);
    const {error} = await client.auth.exchangeCodeForSession(body.code);
    if (error) {
      console.error('OAuth code exchange failed', error.code ?? '', error.status ?? '');
      return accountResponse({ok: false, error: 'code'}, 400, updates);
    }
    const res = accountResponse({ok: true}, 200, updates);
    if (req.cookies.get('yn_oauth_role')?.value === 'owner') {
      try { await client.rpc('yn_become_owner'); } catch {}
      res.cookies.set('yn_oauth_role','',{httpOnly:true,secure:true,sameSite:'lax',path:'/',maxAge:0});
    }
    return res;
  } catch {
    return Response.json({ok: false}, {status: 400});
  }
}
