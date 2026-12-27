import {NextRequest} from 'next/server';
import {liveEnabled} from '@/lib/server/live';
import {accountResponse} from '@/lib/server/account-session-client';
import {liveDraftMedia} from '@/lib/server/place-media';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function GET(req:NextRequest,{params}:Context){if(!liveEnabled())return accountResponse({error:'الخدمة غير مفعّلة'},503);return liveDraftMedia(req,(await params).id)}
export async function POST(req:NextRequest,{params}:Context){if(!liveEnabled())return accountResponse({error:'الخدمة غير مفعّلة'},503);return liveDraftMedia(req,(await params).id)}
export async function DELETE(req:NextRequest,{params}:Context){if(!liveEnabled())return accountResponse({error:'الخدمة غير مفعّلة'},503);return liveDraftMedia(req,(await params).id)}
