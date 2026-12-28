import {NextRequest} from 'next/server';
import {z} from 'zod';
import {readJson} from '@/lib/server/drafts';
import {accountConfiguration, accountResponse} from '@/lib/server/account-session-client';
import {liveClient, liveEnabled, liveSession} from '@/lib/server/live';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Saved places for the signed-in visitor. The database resolves the owner of
// the rows from the verified session, so one account can never read or write
// another account's favourites. Signed-out visitors keep the device copy only.
const mergeInput = z.object({ids: z.array(z.string().uuid()).max(100)}).strict();
const oneInput = z.object({id: z.string().uuid()}).strict();
const idList = z.array(z.string().uuid()).max(200);

function failure(error: {code?: string}, respond: (data: unknown, status: number) => Response) {
  if (error.code === '42501') return respond({error: 'يلزم تسجيل الدخول'}, 401);
  if (error.code === '22023') return respond({error: 'وصلت للحد الأقصى: ١٠٠ مكان محفوظ في الحساب.'}, 400);
  if (error.code === 'P0001') return respond({error: 'المكان غير متاح للحفظ حاليًا.'}, 409);
  console.error('Favorites unavailable');
  return respond({error: 'تعذّرت العملية'}, 503);
}

export async function GET(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  if (!accountConfiguration(req)) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_favorites_list');
    if (error) return failure(error, (d, s) => accountResponse(d, s, session.updates));
    const parsed = idList.safeParse(data);
    return accountResponse({ids: parsed.success ? parsed.data : []}, 200, session.updates);
  } catch {
    console.error('Favorites read failed');
    return accountResponse({error: 'تعذّر تحميل المحفوظات حاليًا.'}, 503, session.updates);
  }
}

// Uploads this device's saved places once, then returns the merged account list.
export async function POST(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  if (req.headers.get('origin') !== session.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403, session.updates);
  const parsed = mergeInput.safeParse(await readJson(req));
  if (!parsed.success) return accountResponse({error: 'بيانات غير صالحة'}, 400, session.updates);
  try {
    const {data, error} = await liveClient(session.token).rpc('yn_favorites_merge', {p_places: parsed.data.ids});
    if (error) return failure(error, (d, s) => accountResponse(d, s, session.updates));
    const ids = idList.safeParse(data);
    return accountResponse({ids: ids.success ? ids.data : []}, 200, session.updates);
  } catch {
    console.error('Favorites merge failed');
    return accountResponse({error: 'تعذّرت مزامنة المحفوظات.'}, 503, session.updates);
  }
}

export async function DELETE(req: NextRequest) {
  if (!liveEnabled()) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const config = accountConfiguration(req);
  if (!config) return accountResponse({error: 'الخدمة غير متاحة حاليًا'}, 503);
  const session = await liveSession(req);
  if (!session) return accountResponse({error: 'يلزم تسجيل الدخول'}, 401);
  if (req.headers.get('origin') !== session.origin) return accountResponse({error: 'الطلب غير مسموح'}, 403, session.updates);
  const parsed = oneInput.safeParse(await readJson(req));
  if (!parsed.success) return accountResponse({error: 'بيانات غير صالحة'}, 400, session.updates);
  try {
    const {error} = await liveClient(session.token).rpc('yn_favorite_set', {p_place: parsed.data.id, p_on: false});
    if (error) return failure(error, (d, s) => accountResponse(d, s, session.updates));
    return accountResponse({removed: true}, 200, session.updates);
  } catch {
    console.error('Favorites remove failed');
    return accountResponse({error: 'تعذّرت العملية'}, 503, session.updates);
  }
}
