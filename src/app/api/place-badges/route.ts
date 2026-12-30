import {NextRequest} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';

export const dynamic = 'force-dynamic';

// شارات الكروت (موثّق / مميّز / شريك) — بتُقرأ من قاعدة البيانات مباشرة،
// والخطة بتتصفّر تلقائيًا لما تاريخ الانتهاء يعدّي.
export async function GET(req: NextRequest) {
  const ids = (req.nextUrl.searchParams.get('ids') || '').split(',').filter(Boolean).slice(0, 40);
  if (!ids.length) return Response.json({}, {headers: {'cache-control': 'no-store'}});
  const parsed = z.array(z.string().uuid()).safeParse(ids);
  if (!parsed.success) return Response.json({}, {headers: {'cache-control': 'no-store'}});
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return Response.json({}, {headers: {'cache-control': 'no-store'}});
  try {
    const client = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}});
    const {data, error} = await client.rpc('yn_place_badges', {p_ids: parsed.data});
    if (error) return Response.json({}, {headers: {'cache-control': 'no-store'}});
    return Response.json(data ?? {}, {headers: {'cache-control': 'no-store'}});
  } catch {
    return Response.json({}, {headers: {'cache-control': 'no-store'}});
  }
}
