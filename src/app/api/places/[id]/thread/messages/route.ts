import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';
import {clientIp, rateLimited} from '@/lib/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const input = z.object({
  threadId: z.string().uuid(),
  body: z.string().trim().min(1).max(1000),
}).strict();

// Sends one message into an existing thread. The RPC derives the sender
// (visitor/owner/admin) from the verified session and enforces a
// per-user rate limit, so the body can never spoof a role.
export async function POST(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  if (rateLimited('chat:'+clientIp(req), 30, 60000)) return accountResponse({error: 'طلبات كتير أوي في وقت قصير، استنى شوية وجرّب تاني.'}, 429);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'الرسالة لازم تكون بين حرف واحد و١٠٠٠ حرف.'}, 400);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_place_message_send', {
      p_thread_id: parsed.data.threadId,
      p_body: parsed.data.body,
    });
    if (error) {
      if (error.code === '22023') return accountResponse({error: 'الرسالة لازم تكون بين حرف واحد و١٠٠٠ حرف.'}, 400, session.updates);
      if (error.code === '42501') {
        const tooFast = /too many/i.test(error.message ?? '');
        return accountResponse(
          {error: tooFast ? 'بتبعت بسرعة أوي؛ استنى شوية وجرّب تاني.' : 'مش هتقدر تبعت في المحادثة دي.'},
          tooFast ? 429 : 403,
          session.updates,
        );
      }
      console.error('Place message send failed');
      return accountResponse({error: 'تعذّر إرسال الرسالة حاليًا.'}, 503, session.updates);
    }
    return accountResponse({ok: true, id: data}, 201, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر إرسال الرسالة حاليًا.'}, 503, session.updates);
  }
}
