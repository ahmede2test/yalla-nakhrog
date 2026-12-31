import {NextRequest} from 'next/server';
import {accountClient, accountConfiguration, accountResponse} from '@/lib/server/account-session-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// بيانات حساب جوجل المرتبط (الاسم/الإيميل/الصورة) لعرضها في زرار الدخول.
export async function GET(req: NextRequest) {
  const config = accountConfiguration(req);
  if (!config) return Response.json({connected: false}, {status: 503});
  try {
    const {client} = accountClient(req, config);
    const {data, error} = await client.auth.getUser();
    const user = data?.user;
    if (error || !user) return accountResponse({connected: false}, 200);
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const name = (typeof meta.full_name === 'string' && meta.full_name) || (typeof meta.name === 'string' && meta.name) || '';
    const avatar = typeof meta.avatar_url === 'string' ? meta.avatar_url : typeof meta.picture === 'string' ? meta.picture : '';
    const providers = Array.isArray(user.app_metadata?.providers) ? (user.app_metadata.providers as string[]) : [];
    return accountResponse({
      connected: Boolean(user.email),
      google: providers.includes('google'),
      name,
      email: user.email ?? '',
      avatar,
    }, 200);
  } catch {
    return Response.json({connected: false}, {status: 200});
  }
}
