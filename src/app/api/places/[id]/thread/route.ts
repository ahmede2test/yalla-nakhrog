import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';
import {clientIp, rateLimited} from '@/lib/server/rate-limit';
import {messagesPayload} from '@/lib/server/place-chat';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const uuid = z.string().uuid();

function placeIdOf(req: NextRequest): string | null {
  const seg = req.nextUrl.pathname.split('/').filter(Boolean);
  const at = seg.indexOf('places');
  const id = at >= 0 ? seg[at + 1] ?? '' : '';
  return uuid.safeParse(id).success ? id : null;
}

// Opens (or reuses) the signed-in visitor's private conversation with the
// place owner. Returns {ownPlace:true} when the caller owns the place, so
// the UI can point owners to their inbox instead of a self-chat.
export async function POST(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  if (rateLimited('thread:'+clientIp(req), 20, 60000)) return accountResponse({error: 'طلبات كتير أوي في وقت قصير، استنى شوية وجرّب تاني.'}, 429);
  const id = placeIdOf(req);
  if (!id) return accountResponse({error: 'المكان غير متاح'}, 404);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول علشان تبعت رسالة لصاحب المكان.'}, 401);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_place_thread_open', {p_place_id: id});
    if (error) {
      if (error.code === '42501') return accountResponse({error: 'المكان غير متاح حاليًا.'}, 404, session.updates);
      console.error('Place thread open failed');
      return accountResponse({error: 'تعذّر فتح المحادثة حاليًا.'}, 503, session.updates);
    }
    if (data === null) return accountResponse({ownPlace: true}, 200, session.updates);
    return accountResponse({threadId: data}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر فتح المحادثة حاليًا.'}, 503, session.updates);
  }
}

// Reads the conversation. The RPC only returns messages to the visitor,
// the owning owner, or an admin.
export async function GET(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const id = placeIdOf(req);
  const thread = z.string().uuid().safeParse(req.nextUrl.searchParams.get('thread') ?? '');
  if (!id || !thread.success) return accountResponse({error: 'المحادثة غير متاحة'}, 404);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_place_thread_messages', {p_thread_id: thread.data});
    if (error) {
      if (error.code === '42501') return accountResponse({error: 'المحادثة غير متاحة.'}, 404, session.updates);
      console.error('Place thread read failed');
      return accountResponse({error: 'تعذّر تحميل الرسائل حاليًا.'}, 503, session.updates);
    }
    return accountResponse({messages: messagesPayload.parse(data)}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تحميل الرسائل حاليًا.'}, 503, session.updates);
  }
}
