import {NextRequest} from 'next/server';
import {z} from 'zod';
import {publicClient} from '@/lib/server/place-reviews';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const REASONS = ['بيانات غير صحيحة', 'المكان مغلق نهائيًا', 'صور أو وصف مضلل', 'أخرى'] as const;
const input = z.object({
  reason: z.enum(REASONS),
  note: z.string().trim().max(500).optional().default(''),
}).strict();

export async function POST(req: NextRequest) {
  const id = req.nextUrl.pathname.split('/').filter(Boolean).at(-2) ?? '';
  if (!z.string().uuid().safeParse(id).success) return Response.json({error: 'المكان غير متاح'}, {status: 404});
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({error: 'اختر سبب البلاغ أولًا.'}, {status: 400});
  const {data, error} = await publicClient().rpc('yn_place_report_add', {
    p_place_id: id,
    p_reason: parsed.data.reason,
    p_note: parsed.data.note,
  });
  if (error) {
    if (error.code === '42501') return Response.json({error: 'المكان غير متاح حاليًا.'}, {status: 404});
    if (error.code === '22023') return Response.json({error: 'بيانات البلاغ غير صحيحة.'}, {status: 400});
    console.error('Place report insert failed');
    return Response.json({error: 'تعذّر إرسال البلاغ حاليًا.'}, {status: 503});
  }
  return Response.json({ok: true, id: data}, {status: 201});
}
