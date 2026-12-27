import {NextRequest} from 'next/server';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';
import {ownerThreadsPayload} from '@/lib/server/place-chat';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Owner inbox: every visitor conversation on the caller's own places,
// newest activity first. The RPC resolves the owner from the verified
// session, so an owner can only ever see their own places' threads.
export async function GET(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_owner_threads');
    if (error) {
      if (error.code === '42501') return accountResponse({error: 'يلزم حساب صاحب مكان.'}, 403, session.updates);
      console.error('Owner threads read failed');
      return accountResponse({error: 'تعذّر تحميل الرسائل حاليًا.'}, 503, session.updates);
    }
    return accountResponse({threads: ownerThreadsPayload.parse(data)}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تحميل الرسائل حاليًا.'}, 503, session.updates);
  }
}
