import 'server-only';
import {NextRequest} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {liveClient,liveRpcState,liveSession} from './live';
import {accountResponse,isAllowedAppOrigin} from './account-session-client';
import {draftId} from './drafts';
import {providerFetch} from './provider-fetch';
import {clientIp,rateLimited} from './rate-limit';

// PR #70 closing package server surface: lightweight place analytics
// events, the owner notification center (unread visitor messages + review
// decisions with read state), and place ownership claims decided by admins.
// All data access goes through SECURITY DEFINER RPCs (see migration
// 20261226190000); this module only validates, rate-limits, and shapes
// responses. No service-role key is used anywhere.

function anonClient() {
  const url = process.env.SUPABASE_URL || '';
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || '';
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    global: {fetch: providerFetch},
  });
}

function originOk(req: NextRequest) {
  const origin = req.headers.get('origin');
  return !origin || isAllowedAppOrigin(origin);
}

const eventKind = z.enum(['view', 'call', 'directions', 'message']);
const eventInput = z.object({kind: eventKind}).strict();

export async function placeEventRoute(req: NextRequest, rawPlace: string) {
  const parsed = draftId.safeParse(rawPlace);
  if (!parsed.success) return accountResponse({error: 'مكان غير صالح'}, 404);
  if (rateLimited(`evt:${clientIp(req)}`, 90, 60_000)) return accountResponse({error: 'طلبات كتير أوي، استنى شوية'}, 429);
  const body = await req.json().catch(() => null);
  const input = eventInput.safeParse(body);
  if (!input.success) return accountResponse({error: 'نوع الحدث غير صالح'}, 400);
  let session: Awaited<ReturnType<typeof liveSession>> = null;
  try { session = await liveSession(req); } catch { session = null; }
  const client = session ? liveClient(session.token) : anonClient();
  if (!client) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  try {
    const {data, error} = await client.rpc('yn_place_event', {p_place: parsed.data, p_kind: input.data.kind});
    if (error) return accountResponse({ok: false}, 502, session?.updates);
    return accountResponse({ok: data === true}, 200, session?.updates);
  } catch {
    return accountResponse({ok: false}, 502, session?.updates);
  }
}

const keysInput = z.object({keys: z.array(z.string().min(1).max(200)).max(50)}).strict();

export async function ownerNotificationsRoute(req: NextRequest) {
  const session = await liveSession(req).catch(() => null);
  if (!session) return accountResponse({error: 'سجّل دخولك أولًا'}, 401);
  try {
    const client = liveClient(session.token);
    if (req.method === 'POST') {
      if (!originOk(req)) return accountResponse({error: 'طلب غير مصرح'}, 403, session.updates);
      const input = keysInput.safeParse(await req.json().catch(() => null));
      if (!input.success) return accountResponse({error: 'بيانات غير صالحة'}, 400, session.updates);
      const {error} = await client.rpc('yn_notifications_mark_read', {p_keys: input.data.keys});
      if (error) return accountResponse({error: 'تعذّر تحديث التنبيهات'}, 502, session.updates);
      return accountResponse({ok: true}, 200, session.updates);
    }
    const {data, error} = await client.rpc('yn_owner_notifications');
    if (error) return accountResponse({error: 'تعذّر تحميل التنبيهات'}, 502, session.updates);
    return accountResponse({notifications: Array.isArray(data) ? data : []}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تحميل التنبيهات'}, 503, session.updates);
  }
}

export async function ownerAnalyticsRoute(req: NextRequest) {
  const session = await liveSession(req).catch(() => null);
  if (!session) return accountResponse({error: 'سجّل دخولك أولًا'}, 401);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_owner_analytics');
    if (error) return accountResponse({error: 'تعذّر تحميل التحليلات'}, 502, session.updates);
    return accountResponse({analytics: Array.isArray(data) ? data : []}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تحميل التحليلات'}, 503, session.updates);
  }
}

export async function claimInfoRoute(req: NextRequest, rawPlace: string) {
  const parsed = draftId.safeParse(rawPlace);
  if (!parsed.success) return accountResponse({info: null}, 404);
  let session: Awaited<ReturnType<typeof liveSession>> = null;
  try { session = await liveSession(req); } catch { session = null; }
  const client = session ? liveClient(session.token) : anonClient();
  if (!client) return accountResponse({info: null}, 503, session?.updates);
  try {
    const {data, error} = await client.rpc('yn_place_claim_info', {p_place: parsed.data});
    if (error || !data || typeof data !== 'object') return accountResponse({info: null}, 404, session?.updates);
    return accountResponse({info: data}, 200, session?.updates);
  } catch {
    return accountResponse({info: null}, 503, session?.updates);
  }
}

const claimInput = z.object({
  phone: z.string().trim().min(8).max(30),
  note: z.string().trim().max(500).optional(),
}).strict();

export async function claimSubmitRoute(req: NextRequest, rawPlace: string) {
  const parsed = draftId.safeParse(rawPlace);
  if (!parsed.success) return accountResponse({error: 'مكان غير صالح'}, 404);
  const session = await liveSession(req).catch(() => null);
  if (!session) return accountResponse({error: 'سجّل دخولك أولًا علشان تطلب الملكية'}, 401);
  if (!originOk(req)) return accountResponse({error: 'طلب غير مصرح'}, 403, session.updates);
  const input = claimInput.safeParse(await req.json().catch(() => null));
  if (!input.success) return accountResponse({error: 'اكتب رقم موبايل صحيح (٨ أرقام على الأقل) للتواصل معاك.'}, 400, session.updates);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_place_claim_submit', {
      p_place: parsed.data,
      p_phone: input.data.phone,
      p_note: input.data.note ?? null,
    });
    if (error) return accountResponse({error: 'تعذّر إرسال الطلب حاليًا'}, 502, session.updates);
    if (data !== true) return accountResponse({error: 'مش هينفع تطلب ملكية المكان ده من حسابك — يمكن يكون ملكك أصلًا أو فيه طلب معلّق. راجع مساحة صاحب المكان.'}, 400, session.updates);
    return accountResponse({ok: true}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر إرسال الطلب حاليًا'}, 503, session.updates);
  }
}

async function adminSession(req: NextRequest) {
  const session = await liveSession(req).catch(() => null);
  if (!session) return null;
  try {
    const state = await liveRpcState(session.token);
    return state.role === 'admin' ? session : null;
  } catch {
    return null;
  }
}

export async function adminClaimsRoute(req: NextRequest) {
  const session = await adminSession(req);
  if (!session) return accountResponse({error: 'غير مصرح'}, 403);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_admin_claims');
    if (error) return accountResponse({error: 'تعذّر تحميل طلبات الملكية'}, 502, session.updates);
    return accountResponse({claims: Array.isArray(data) ? data : []}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تحميل طلبات الملكية'}, 503, session.updates);
  }
}

const decideInput = z.object({decision: z.enum(['approved', 'rejected'])}).strict();

export async function adminClaimDecideRoute(req: NextRequest, rawClaim: string) {
  const parsed = draftId.safeParse(rawClaim);
  if (!parsed.success) return accountResponse({error: 'طلب غير صالح'}, 404);
  const session = await adminSession(req);
  if (!session) return accountResponse({error: 'غير مصرح'}, 403);
  if (!originOk(req)) return accountResponse({error: 'طلب غير مصرح'}, 403, session.updates);
  const input = decideInput.safeParse(await req.json().catch(() => null));
  if (!input.success) return accountResponse({error: 'قرار غير صالح'}, 400, session.updates);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_claim_decide', {
      p_claim: parsed.data,
      p_decision: input.data.decision,
    });
    if (error) return accountResponse({error: 'تعذّر تنفيذ القرار'}, 502, session.updates);
    if (data !== true) return accountResponse({error: 'الطلب مش موجود أو اتحسم خلاص'}, 400, session.updates);
    return accountResponse({ok: true}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تنفيذ القرار'}, 503, session.updates);
  }
}
