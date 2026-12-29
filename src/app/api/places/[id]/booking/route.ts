import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountResponse} from '@/lib/server/account-session-client';
import {clientIp, rateLimited} from '@/lib/server/rate-limit';
import {publicClient} from '@/lib/server/place-reviews';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const input = z.object({
  code: z.string().min(4).max(16),
  kind: z.enum(['table', 'order', 'event']),
  name: z.string().trim().min(2).max(80),
  mobile: z.string().regex(/^01[0125]\d{8}$/),
  people: z.string().max(8).nullish(),
  day: z.string().max(20).nullish(),
  time: z.string().max(20).nullish(),
  items: z.array(z.object({name: z.string().max(80), qty: z.number().int().min(1).max(20)})).max(30).nullish(),
  note: z.string().max(300).nullish(),
  occasion: z.string().max(40).nullish(),
}).strict();

// يحفظ الطلب عندنا قبل/مع فتح واتساب، عشان صاحب المكان يشوف كل الطلبات
// في مكان واحد ويرد على كل واحد برقمه — بدل ما كله يبقى محادثة واتساب واحدة.
export async function POST(req: NextRequest, {params}: {params: Promise<{id: string}>}) {
  const client = publicClient();
  if (!client) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (rateLimited('booking:' + clientIp(req), 12, 60000)) return accountResponse({error: 'طلبات كتير أوي؛ استنى دقيقة.'}, 429);
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) return accountResponse({error: 'المكان غير صحيح'}, 400);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'بيانات الطلب غير مكتملة'}, 400);
  try {
    const {data, error} = await client.rpc('yn_booking_create', {
      p_place: id.data,
      p_code: parsed.data.code,
      p_kind: parsed.data.kind,
      p_name: parsed.data.name,
      p_mobile: parsed.data.mobile,
      p_people: parsed.data.people ?? null,
      p_day: parsed.data.day ?? null,
      p_time: parsed.data.time ?? null,
      p_items: parsed.data.items ?? null,
      p_note: parsed.data.note ?? null,
      p_occasion: parsed.data.occasion ?? null,
    });
    if (error) return accountResponse({error: 'تعذّر حفظ الطلب'}, 400);
    return accountResponse({ok: true, code: data}, 201);
  } catch {
    return accountResponse({error: 'تعذّر حفظ الطلب'}, 503);
  }
}
