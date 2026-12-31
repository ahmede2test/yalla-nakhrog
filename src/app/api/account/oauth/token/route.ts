import {NextRequest} from 'next/server';
import {accountClient, accountConfiguration, accountResponse} from '@/lib/server/account-session-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// شبكة أمان: لو Supabase رجّع التوكن في الهاش (implicit flow) مش كود،
// بنحوّله لجلسة موقع حقيقية بنفس الكوكي.
export async function POST(req: NextRequest) {
  const config = accountConfiguration(req);
  if (!config) return Response.json({ok: false}, {status: 503});
  let body: {access_token?: string; refresh_token?: string};
  try {
    body = await req.json();
  } catch {
    return Response.json({ok: false}, {status: 400});
  }
  if (!body?.access_token) return Response.json({ok: false}, {status: 400});
  try {
    const {client, updates} = accountClient(req, config);
    const {error} = await client.auth.setSession({
      access_token: body.access_token,
      refresh_token: body.refresh_token ?? '',
    });
    if (error) return accountResponse({ok: false}, 400, updates);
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
