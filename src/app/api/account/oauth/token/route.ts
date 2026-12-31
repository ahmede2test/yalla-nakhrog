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
    return accountResponse({ok: true}, 200, updates);
  } catch {
    return Response.json({ok: false}, {status: 400});
  }
}
