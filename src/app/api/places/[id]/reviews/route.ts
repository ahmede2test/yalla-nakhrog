import {NextRequest} from 'next/server';
import {z} from 'zod';
import {publicClient, readPlaceReviews} from '@/lib/server/place-reviews';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const input = z.object({
  author_name: z.string().trim().min(1).max(60),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(600).optional().default(''),
}).strict();

function idOf(req: NextRequest): string | null {
  const id = req.nextUrl.pathname.split('/').filter(Boolean).at(-2) ?? '';
  return z.string().uuid().safeParse(id).success ? id : null;
}

export async function GET(req: NextRequest) {
  const id = idOf(req);
  if (!id) return Response.json({error: 'المكان غير متاح'}, {status: 404});
  return Response.json(await readPlaceReviews(id));
}

export async function POST(req: NextRequest) {
  const id = idOf(req);
  if (!id) return Response.json({error: 'المكان غير متاح'}, {status: 404});
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({error: 'بيانات التقييم غير صحيحة؛ الاسم والتقييم مطلوبان.'}, {status: 400});
  const {data, error} = await publicClient().rpc('yn_place_review_add', {
    p_place_id: id,
    p_author: parsed.data.author_name,
    p_rating: parsed.data.rating,
    p_comment: parsed.data.comment,
  });
  if (error) {
    if (error.code === '42501') return Response.json({error: 'المكان غير متاح للتقييم حاليًا.'}, {status: 404});
    if (error.code === '22023') return Response.json({error: 'بيانات التقييم غير صحيحة.'}, {status: 400});
    console.error('Place review insert failed');
    return Response.json({error: 'تعذّر حفظ التقييم حاليًا.'}, {status: 503});
  }
  return Response.json({ok: true, id: data}, {status: 201});
}
