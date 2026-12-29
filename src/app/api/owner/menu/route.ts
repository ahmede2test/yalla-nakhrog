import {NextRequest} from 'next/server';
import {z} from 'zod';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const item = z.object({
  name: z.string().trim().min(1).max(80),
  price: z.string().trim().max(40).optional().default(''),
  description: z.string().trim().max(200).optional(),
  section: z.string().trim().max(40).optional(),
  image: z.string().trim().max(300).optional(),
}).strict();
const body = z.object({place: z.string().uuid(), items: z.array(item).max(300)}).strict();

// منيو صاحب المكان: أقسام وأصناف، بيتكتبوا في مكان واحد والترتيب بيوصل لكل حاجة
// (صفحة المكان + شيت الطلب + رسالة واتساب + صندوق الطلبات).
export async function GET(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  const raw = req.nextUrl.searchParams.get('place');
  // من غير «place»: بنرجّع الأماكن اللي للمستخدم صلاحية عليها (صاحب المكان أو المدير)
  if (!raw) {
    try {
      const {data, error} = await liveClient(session.token).rpc('yn_manageable_places');
      if (error) return accountResponse({error: 'تعذّر تحميل الأماكن'}, 403, session.updates);
      return accountResponse({places: Array.isArray(data) ? data : []}, 200, session.updates);
    } catch {
      return accountResponse({error: 'تعذّر تحميل الأماكن'}, 503, session.updates);
    }
  }
  const place = z.string().uuid().safeParse(raw);
  if (!place.success) return accountResponse({error: 'اختار المكان الأول'}, 400);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_owner_menu', {p_place: place.data});
    if (error) return accountResponse({error: 'تعذّر تحميل المنيو'}, 403, session.updates);
    return accountResponse({items: Array.isArray(data) ? data : []}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر تحميل المنيو'}, 503, session.updates);
  }
}

export async function POST(req: NextRequest) {
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (req.headers.get('origin') !== config.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return accountResponse({error: 'بيانات المنيو غير صحيحة'}, 400);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_owner_menu_save', {p_place: parsed.data.place, p_items: parsed.data.items});
    if (error) return accountResponse({error: error.code === '42501' ? 'المكان ده مش بتاعك' : 'تعذّر حفظ المنيو'}, 403, session.updates);
    return accountResponse({ok: true, count: data}, 200, session.updates);
  } catch {
    return accountResponse({error: 'تعذّر حفظ المنيو'}, 503, session.updates);
  }
}
