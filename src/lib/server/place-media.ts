import 'server-only';
import {NextRequest,NextResponse} from 'next/server';
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {liveClient,liveSession} from './live';
import {accountResponse} from './account-session-client';
import {draftId} from './drafts';
import {providerFetch} from './provider-fetch';

// Owner-uploaded place media (menu file, place video). Files live in
// Supabase Storage buckets (public read, owner-write by user-id folder);
// uploads go browser -> storage via signed URLs issued here, so large files
// never pass through our own serverless body limit. Attachments are recorded
// by SECURITY DEFINER RPCs and snapshotted into submissions by trigger, so
// only reviewed + approved media is ever served (yn_place_media re-checks).

export const MEDIA_KINDS = {
 menu: { bucket: 'place-menus', maxBytes: 10 * 1024 * 1024, mimes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] },
 video: { bucket: 'place-videos', maxBytes: 50 * 1024 * 1024, mimes: ['video/mp4', 'video/webm'] },
} as const;
export type MediaKind = keyof typeof MEDIA_KINDS;

const MIME_EXT: Record<string, string> = {
 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
 'video/mp4': 'mp4', 'video/webm': 'webm',
};
const KIND_LABEL: Record<MediaKind, string> = {
 menu: 'المنيو كملف: PDF أو صورة (JPG/PNG/WebP) حتى ١٠ ميجابايت',
 video: 'الفيديو: MP4 أو WebM حتى ٥٠ ميجابايت',
};
const PATH_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(menu|video)\/[0-9a-f-]{36}\.(pdf|jpg|jpeg|png|webp|mp4|webm)$/;

function kindOf(raw: unknown): MediaKind | null {
 return raw === 'menu' || raw === 'video' ? raw : null;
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

function objectPublicUrl(kind: MediaKind, path: string) {
 const base = process.env.SUPABASE_URL || '';
 return `${base}/storage/v1/object/public/${MEDIA_KINDS[kind].bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

type MediaInfo = { path: string; name: string; mime: string };
function parseMediaInfo(data: unknown): MediaInfo | null {
 if (!data || typeof data !== 'object') return null;
 const d = data as Record<string, unknown>;
 if (typeof d.path !== 'string' || !d.path) return null;
 return { path: d.path, name: typeof d.name === 'string' ? d.name : '', mime: typeof d.mime === 'string' ? d.mime : '' };
}

async function streamByInfo(req: NextRequest, kind: MediaKind, info: MediaInfo) {
 const key = process.env.SUPABASE_PUBLISHABLE_KEY || '';
 const headers: Record<string, string> = { apikey: key };
 const range = req.headers.get('range');
 if (range) headers.range = range;
 let up: Response;
 try { up = await fetch(objectPublicUrl(kind, info.path), { headers }); }
 catch { return accountResponse({ error: 'الملف غير متاح' }, 404); }
 if (!up.ok && up.status !== 206) return accountResponse({ error: 'الملف غير متاح' }, 404);
 const out = new Headers();
 out.set('content-type', info.mime || up.headers.get('content-type') || 'application/octet-stream');
 out.set('cache-control', 'public, max-age=300, stale-while-revalidate=3600');
 out.set('x-content-type-options', 'nosniff');
 out.set('content-disposition', 'inline');
 for (const h of ['content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
  const v = up.headers.get(h);
  if (v) out.set(h, v);
 }
 return new NextResponse(up.body, { status: up.status, headers: out });
}

export async function signMediaUpload(req: NextRequest) {
 const session = await liveSession(req);
 if (!session) return accountResponse({ error: 'يلزم تسجيل الدخول' }, 401);
 const respond = (data: unknown, status: number) => accountResponse(data, status, session.updates);
 if (req.headers.get('origin') !== session.origin) return respond({ error: 'الطلب غير مسموح' }, 403);
 let body: Record<string, unknown> = {};
 try { body = await req.json(); } catch { return respond({ error: 'بيانات غير صالحة' }, 400); }
 const kind = kindOf(body.kind);
 const mime = typeof body.mime === 'string' ? body.mime.toLowerCase() : '';
 if (!kind || !MEDIA_KINDS[kind].mimes.includes(mime as never) || !MIME_EXT[mime]) {
  return respond({ error: kind ? KIND_LABEL[kind] : 'نوع ملف غير صالح' }, 400);
 }
 const path = `${session.userId}/${kind}/${randomUUID()}.${MIME_EXT[mime]}`;
 try {
  const client = liveClient(session.token);
  const { data, error } = await client.storage.from(MEDIA_KINDS[kind].bucket).createSignedUploadUrl(path, { upsert: true });
  if (error || !data) return respond({ error: 'تعذّر تجهيز الرفع، حاول تاني' }, 503);
  return respond({ signedUrl: data.signedUrl, path }, 200);
 } catch { console.error('Media sign-upload failed'); return respond({ error: 'تعذّرت العملية' }, 503); }
}

export async function liveDraftMedia(req: NextRequest, rawPlace: string) {
 const parsed = draftId.safeParse(rawPlace);
 if (!parsed.success) return accountResponse({ error: 'بيانات غير صالحة' }, 400);
 const session = await liveSession(req);
 if (!session) return accountResponse({ error: 'يلزم تسجيل الدخول' }, 401);
 const respond = (data: unknown, status: number) => accountResponse(data, status, session.updates);
 const method = req.method.toUpperCase();
 if (method !== 'GET' && req.headers.get('origin') !== session.origin) return respond({ error: 'الطلب غير مسموح' }, 403);
 const client = liveClient(session.token);
 const refresh = async () => {
  const { data, error } = await client.rpc('yn_draft_media_get', { p_place: parsed.data });
  if (error) throw error;
  return data ?? {};
 };
 try {
  if (method === 'GET') return respond({ media: await refresh() }, 200);
  if (method === 'DELETE') {
   const kind = kindOf(req.nextUrl.searchParams.get('kind'));
   if (!kind) return respond({ error: 'بيانات غير صالحة' }, 400);
   const { data, error } = await client.rpc('yn_draft_media_remove', { p_place: parsed.data, p_kind: kind });
   if (error) return respond({ error: (error as { code?: string }).code === '42501' ? 'المكان غير متاح' : 'تعذّرت العملية' }, (error as { code?: string }).code === '42501' ? 404 : 503);
   const oldPath = typeof data === 'string' ? data : null;
   if (oldPath) {
    try { await client.storage.from(MEDIA_KINDS[kind].bucket).remove([oldPath]); }
    catch { console.error('Media storage remove failed'); }
   }
   return respond({ media: await refresh() }, 200);
  }
  if (method === 'POST') {
   let body: Record<string, unknown> = {};
   try { body = await req.json(); } catch { return respond({ error: 'بيانات غير صالحة' }, 400); }
   const kind = kindOf(body.kind);
   const path = typeof body.path === 'string' ? body.path : '';
   const name = typeof body.name === 'string' ? body.name.split(/[\\/]/).pop() || '' : '';
   if (!kind || !PATH_RE.test(path) || !path.startsWith(`${session.userId}/${kind}/`) || !name) {
    return respond({ error: 'بيانات الملف غير صالحة' }, 400);
   }
   const spec = MEDIA_KINDS[kind];
   let verifiedMime = '';
   try {
    const head = await fetch(objectPublicUrl(kind, path), { method: 'HEAD', headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY || '' } });
    if (!head.ok) return respond({ error: 'الملف لم يُرفع بعد؛ حاول تاني' }, 400);
    const len = Number(head.headers.get('content-length'));
    if (Number.isFinite(len) && len > spec.maxBytes) return respond({ error: KIND_LABEL[kind] }, 400);
    const ct = (head.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!spec.mimes.includes(ct as never)) return respond({ error: KIND_LABEL[kind] }, 400);
    verifiedMime = ct;
   } catch { return respond({ error: 'تعذّر التحقق من الملف؛ حاول تاني' }, 503); }
   // Replace any previous file for this kind so storage does not accumulate orphans.
   const { data: prev } = await client.rpc('yn_draft_media_get', { p_place: parsed.data });
   const { error } = await client.rpc('yn_draft_media_attach', { p_place: parsed.data, p_kind: kind, p_path: path, p_name: name.slice(0, 120), p_mime: verifiedMime });
   if (error) return respond({ error: (error as { code?: string }).code === '42501' ? 'المكان غير متاح' : 'تعذّرت العملية' }, (error as { code?: string }).code === '42501' ? 404 : 503);
   const prevPath = (prev as Record<string, { path?: string }> | null)?.[kind]?.path;
   if (prevPath && prevPath !== path) {
    try { await client.storage.from(spec.bucket).remove([prevPath]); }
    catch { console.error('Media storage replace-cleanup failed'); }
   }
   return respond({ media: await refresh() }, 200);
  }
  return respond({ error: 'طلب غير صالح' }, 400);
 } catch { console.error('Draft media failed'); return respond({ error: 'تعذّرت العملية' }, 503); }
}

export async function getPlaceMediaInfo(placeId: string, kind: MediaKind): Promise<MediaInfo | null> {
 const client = publicClient();
 if (!client) return null;
 try {
  const { data, error } = await client.rpc('yn_place_media', { p_place: placeId, p_kind: kind });
  if (error) return null;
  return parseMediaInfo(data);
 } catch { return null; }
}

export async function getPublishedMedia(placeId: string): Promise<{ menuMime: string | null; video: boolean }> {
 const [menu, video] = await Promise.all([getPlaceMediaInfo(placeId, 'menu'), getPlaceMediaInfo(placeId, 'video')]);
 return { menuMime: menu?.mime || null, video: !!video };
}

export async function placeMediaResponse(req: NextRequest, rawPlace: string, kind: MediaKind) {
 const parsed = draftId.safeParse(rawPlace);
 if (!parsed.success) return accountResponse({ error: 'الملف غير متاح' }, 404);
 const info = await getPlaceMediaInfo(parsed.data, kind);
 if (!info) return accountResponse({ error: 'الملف غير متاح' }, 404);
 return streamByInfo(req, kind, info);
}

export async function submissionMediaResponse(req: NextRequest, rawSubmission: string, kind: MediaKind | null) {
 const parsed = draftId.safeParse(rawSubmission);
 if (!parsed.success || !kind) return accountResponse({ error: 'بيانات غير صالحة' }, 400);
 const session = await liveSession(req);
 if (!session) return accountResponse({ error: 'يلزم تسجيل الدخول' }, 401);
 try {
  const client = liveClient(session.token);
  const { data, error } = await client.rpc('yn_submission_media', { p_submission: parsed.data, p_kind: kind });
  if (error) return accountResponse({ error: 'غير متاح' }, 404, session.updates);
  const info = parseMediaInfo(data);
  if (!info) return accountResponse({ error: 'الملف غير متاح' }, 404, session.updates);
  const res = await streamByInfo(req, kind, info);
  if (res instanceof NextResponse && session.updates?.length) {
   for (const u of session.updates) res.cookies.set(u.name, u.value, { ...u.options, domain: undefined, path: '/', secure: true, httpOnly: true, sameSite: 'lax' });
  }
  return res;
 } catch { return accountResponse({ error: 'تعذّرت العملية' }, 503, session.updates); }
}

export async function submissionMediaExists(req: NextRequest, rawSubmission: string, kind: MediaKind | null) {
 const parsed = draftId.safeParse(rawSubmission);
 if (!parsed.success || !kind) return accountResponse({ exists: false }, 404);
 const session = await liveSession(req);
 if (!session) return accountResponse({ exists: false }, 401);
 try {
  const client = liveClient(session.token);
  const { data, error } = await client.rpc('yn_submission_media', { p_submission: parsed.data, p_kind: kind });
  if (error || !parseMediaInfo(data)) return accountResponse({ exists: false }, 404, session.updates);
  return accountResponse({ exists: true }, 200, session.updates);
 } catch { return accountResponse({ exists: false }, 503, session.updates); }
}
