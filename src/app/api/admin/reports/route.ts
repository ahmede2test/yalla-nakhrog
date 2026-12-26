import {NextRequest} from 'next/server';
import {z} from 'zod';
import {liveClient, liveRpcState, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function adminClient(req: NextRequest) {
  const session = await liveSession(req);
  if (!session) return {error: Response.json({error: 'يلزم تسجيل الدخول'}, {status: 401})};
  try {
    const state = await liveRpcState(session.token);
    if (state.role !== 'admin') return {error: Response.json({error: 'غير مصرح'}, {status: 403})};
  } catch {
    return {error: Response.json({error: 'تعذّر التحقق من الصلاحية'}, {status: 503})};
  }
  return {client: liveClient(session.token)};
}

export async function GET(req: NextRequest) {
  const auth = await adminClient(req);
  if ('error' in auth) return auth.error;
  const {data, error} = await auth.client.rpc('yn_admin_reports_list');
  if (error) { console.error('Admin reports list failed'); return Response.json({error: 'تعذّر تحميل البلاغات'}, {status: 503}); }
  return Response.json({reports: Array.isArray(data) ? data : []});
}

const patchInput = z.object({id: z.string().uuid()}).strict();

export async function PATCH(req: NextRequest) {
  const parsed = patchInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({error: 'بيانات غير صالحة'}, {status: 400});
  const auth = await adminClient(req);
  if ('error' in auth) return auth.error;
  const {data, error} = await auth.client.rpc('yn_admin_report_handle', {p_report: parsed.data.id});
  if (error) { console.error('Admin report handle failed'); return Response.json({error: 'تعذّر تحديث البلاغ'}, {status: 503}); }
  return Response.json({ok: data === true});
}
