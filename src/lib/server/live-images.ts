import 'server-only';
import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {liveClient,liveSession} from './live';
import {accountResponse} from './account-session-client';
import {draftId} from './drafts';
import {readPlaceImage} from './place-images';
import {isShowcasePlace} from '../amenities';
import {providerFetch} from './provider-fetch';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

// Live-journey place photos. Uploads land in app_private.draft_images via
// SECURITY DEFINER RPCs, are snapshotted into submission_images on submit and
// republished into place_images on approval. Bytes are always normalized
// JPEG (<=1MB) by readPlaceImage/sharp before they reach the database.

type Updates = Parameters<typeof accountResponse>[2];
type RpcErrorLike = { code?: string; message?: string };

function withCookies(res: NextResponse, updates: Updates) {
 for (const { name, value, options } of updates ?? []) res.cookies.set(name, value, { ...options, domain: undefined, path: '/', secure: true, httpOnly: true, sameSite: 'lax' });
 return res;
}

// Place photos are read-only once published, so they can live in the browser
// and the CDN cache for a day instead of five minutes (PageSpeed flagged the
// old 5-minute policy). A replaced photo still shows up within a day.
const IMAGE_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';

function imageBytesResponse(buf: Buffer, cache: string, updates: Updates = [], type = 'image/jpeg') {
 const res = new NextResponse(new Uint8Array(buf), { status: 200, headers: { 'content-type': type, 'cache-control': cache, 'x-content-type-options': 'nosniff' } });
 return withCookies(res, updates);
}

// ?w=480 asks for a width-limited WebP version: a 56px avatar no longer
// downloads the full 1600px photo (PageSpeed "improve image delivery").
function widthFrom(raw: string | null | undefined): number {
 if (!raw) return 0;
 const n = Number.parseInt(raw, 10);
 return Number.isFinite(n) && n > 0 ? Math.min(1600, Math.max(48, n)) : 0;
}

// sharp is loaded lazily: if the native binary is ever unavailable the route
// must still serve the original photo instead of failing.
type SharpLike = (input: Buffer, options?: { failOn?: string }) => { rotate: () => { resize: (o: { width: number; withoutEnlargement: boolean }) => { webp: (o: { quality: number; effort: number }) => { toBuffer: () => Promise<Buffer> } } } };
let sharpModule: SharpLike | null | undefined;
async function loadSharp(): Promise<SharpLike | null> {
 if (sharpModule !== undefined) return sharpModule;
 try {
  const mod = (await import('sharp')) as unknown as { default?: SharpLike };
  sharpModule = mod.default ?? (mod as unknown as SharpLike);
 } catch { sharpModule = null; }
 return sharpModule;
}

async function resizedImage(buf: Buffer, width: number): Promise<{ bytes: Buffer; type: string } | null> {
 if (!width) return null;
 const sharp = await loadSharp();
 if (!sharp) return null;
 try {
  const bytes = await sharp(buf, { failOn: 'none' }).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 74, effort: 4 }).toBuffer();
  return bytes.length ? { bytes, type: 'image/webp' } : null;
 } catch { return null; }
}

function decodeImagePayload(data: unknown): Buffer | null {
 if (!data || typeof data !== 'object') return null;
 const rec = data as Record<string, unknown>;
 if (rec.content_type !== 'image/jpeg' || typeof rec.data_b64 !== 'string') return null;
 try { const buf = Buffer.from(rec.data_b64, 'base64'); return buf.length ? buf : null; } catch { return null; }
}

function rpcFailure(error: RpcErrorLike, respond: (data: unknown, status: number) => NextResponse, forbidden = 'المكان غير متاح') {
 if (error.code === '23514') return respond({ error: 'الحد الأقصى أربع صور لكل مكان' }, 409);
 if (error.code === '42501') return respond({ error: forbidden }, 404);
 return respond({ error: 'تعذرت العملية' }, 503);
}

function positionFrom(raw: string | null): number {
 const n = Number.parseInt(raw ?? '0', 10);
 return Number.isFinite(n) ? Math.min(3, Math.max(0, n)) : 0;
}

const imageListOut = z.array(z.object({ id: z.string().uuid() })).max(4);

export async function liveDraftImages(req: NextRequest, action: 'list' | 'create', rawPlace: string) {
 const parsed = draftId.safeParse(rawPlace);
 if (!parsed.success) return accountResponse({ error: 'بيانات غير صالحة' }, 400);
 const session = await liveSession(req);
 if (!session) return accountResponse({ error: 'يلزم تسجيل الدخول' }, 401);
 const respond = (data: unknown, status: number) => accountResponse(data, status, session.updates);
 if (action === 'create' && req.headers.get('origin') !== session.origin) return respond({ error: 'الطلب غير مسموح' }, 403);
 try {
  const client = liveClient(session.token);
  if (action === 'list') {
   const { data, error } = await client.rpc('yn_draft_image_list', { p_place: parsed.data });
   if (error) return rpcFailure(error, respond);
   return respond({ images: imageListOut.parse(data) }, 200);
  }
  const image = await readPlaceImage(req);
  if (!image) return respond({ error: 'اختر صورة JPEG أو PNG سليمة بحجم لا يزيد عن ٣ ميجابايت' }, 400);
  const { data, error } = await client.rpc('yn_draft_image_add', { p_place: parsed.data, p_data: '\\x' + image.toString('hex') });
  if (error) return rpcFailure(error, respond);
  return respond({ image: { id: z.string().uuid().parse(data) } }, 201);
 } catch { console.error('Live draft images failed'); return respond({ error: 'تعذرت العملية' }, 503); }
}

export async function liveDraftImage(req: NextRequest, action: 'get' | 'remove', rawPlace: string, rawImage: string) {
 const place = draftId.safeParse(rawPlace);
 const image = draftId.safeParse(rawImage);
 if (!place.success || !image.success) return accountResponse({ error: 'بيانات غير صالحة' }, 400);
 const session = await liveSession(req);
 if (!session) return accountResponse({ error: 'يلزم تسجيل الدخول' }, 401);
 const respond = (data: unknown, status: number) => accountResponse(data, status, session.updates);
 if (action === 'remove' && req.headers.get('origin') !== session.origin) return respond({ error: 'الطلب غير مسموح' }, 403);
 try {
  const client = liveClient(session.token);
  if (action === 'get') {
   const { data, error } = await client.rpc('yn_draft_image_data', { p_place: place.data, p_image: image.data });
   if (error) return rpcFailure(error, respond);
   const buf = decodeImagePayload(data);
   if (!buf) return respond({ error: 'الصورة غير متاحة' }, 404);
   return imageBytesResponse(buf, 'private, no-store', session.updates);
  }
  const { data, error } = await client.rpc('yn_draft_image_remove', { p_place: place.data, p_image: image.data });
  if (error) return rpcFailure(error, respond);
  return data === true ? respond({ removed: true }, 200) : respond({ error: 'الصورة غير متاحة' }, 404);
 } catch { console.error('Live draft image failed'); return respond({ error: 'تعذرت العملية' }, 503); }
}

export async function liveSubmissionImage(req: NextRequest, rawSubmission: string, rawPosition: string | null) {
 const parsed = draftId.safeParse(rawSubmission);
 if (!parsed.success) return accountResponse({ error: 'بيانات غير صالحة' }, 400);
 const session = await liveSession(req);
 if (!session) return accountResponse({ error: 'يلزم تسجيل الدخول' }, 401);
 const respond = (data: unknown, status: number) => accountResponse(data, status, session.updates);
 try {
  const client = liveClient(session.token);
  const { data, error } = await client.rpc('yn_submission_image_data', { p_submission: parsed.data, p_position: positionFrom(rawPosition) });
  if (error) return rpcFailure(error, respond, 'هذه الصور متاحة للمراجع فقط');
  const buf = decodeImagePayload(data);
  if (!buf) return respond({ error: 'الصورة غير متاحة' }, 404);
  return imageBytesResponse(buf, 'private, no-store', session.updates);
 } catch { console.error('Live submission image failed'); return respond({ error: 'تعذرت العملية' }, 503); }
}

function publicClient() {
 const url = process.env.SUPABASE_URL || '';
 const key = process.env.SUPABASE_PUBLISHABLE_KEY || '';
 if (!key) return null;
 try {
  const u = new URL(url);
  if (u.protocol !== 'https:' || url !== u.origin || !/^[a-z0-9-]+\.supabase\.co$/.test(u.hostname)) return null;
 } catch { return null; }
 return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: providerFetch } });
}


// Owner-approved showcase places (temporary front-page content seeded by the
// site owner, deleted once real owner submissions arrive) carry
// "showcase": true in their published snapshot and have no uploaded bytes.
// For those ONLY, serve the matching bundled display photo per category so
// the front page shows real photos instead of empty covers. Real published
// places always have DB bytes and never reach this fallback because the
// showcase flag is absent from their snapshots.
const SHOWCASE_FILES: Record<string, string[]> = {
 restaurant: ['restaurant.webp', 'restaurant-2.webp', 'restaurant-3.webp'],
 cafe: ['cafe.webp', 'cafe-2.webp', 'cafe-3.webp'],
 entertainment: ['fun.webp', 'fun-2.webp', 'fun-3.webp'],
};
async function showcaseImageResponse(client: ReturnType<typeof publicClient>, placeId: string, position: number, width = 0) {
 if (!client || position !== 0) return null;
 try {
  const { data, error } = await client.rpc('yn_public_catalog', { p_query: '', p_category: '', p_offset: 0, p_id: placeId });
  if (error || !Array.isArray(data) || !data[0]) return null;
  const row = data[0] as Record<string, unknown>;
  if (!isShowcasePlace(placeId)) return null;
  const files = SHOWCASE_FILES[String(row.category ?? '')];
  if (!files) return null;
  let h = 0;
  for (const ch of placeId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const file = files[h % files.length];
  let bytes: Buffer | null = null;
  for (const base of [path.join(process.cwd(), 'public', 'images'), path.join(process.cwd(), '.next', 'server', 'public', 'images'), path.join('public', 'images')]) {
   try { bytes = await readFile(path.join(base, file)); break; } catch { /* try next candidate path */ }
  }
  if (!bytes) return null;
  const small = await resizedImage(bytes, width);
  if (small) return new NextResponse(new Uint8Array(small.bytes), { headers: { 'content-type': small.type, 'cache-control': IMAGE_CACHE, 'x-content-type-options': 'nosniff' } });
  return new NextResponse(new Uint8Array(bytes), { headers: { 'content-type': 'image/webp', 'cache-control': IMAGE_CACHE, 'x-content-type-options': 'nosniff' } });
 } catch { return null; }
}

export async function placeImageResponse(rawPlace: string, rawPosition: string | null, rawWidth: string | null = null) {
 const parsed = draftId.safeParse(rawPlace);
 const notFound = () => accountResponse({ error: 'الصورة غير متاحة' }, 404);
 if (!parsed.success) return notFound();
 const width = widthFrom(rawWidth);
 const client = publicClient();
 if (!client) return notFound();
 try {
  const { data, error } = await client.rpc('yn_place_image_data', { p_place: parsed.data, p_position: positionFrom(rawPosition) });
  if (error) return notFound();
  const buf = decodeImagePayload(data);
  if (!buf) return (await showcaseImageResponse(client, parsed.data, positionFrom(rawPosition), width)) ?? notFound();
  const small = await resizedImage(buf, width);
  if (small) return imageBytesResponse(small.bytes, IMAGE_CACHE, [], small.type);
  return imageBytesResponse(buf, IMAGE_CACHE);
 } catch { return notFound(); }
}
