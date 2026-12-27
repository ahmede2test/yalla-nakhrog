import {NextRequest} from 'next/server';
import {liveEnabled} from '@/lib/server/live';
import {accountResponse} from '@/lib/server/account-session-client';
import {signMediaUpload} from '@/lib/server/place-media';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function POST(req:NextRequest){if(!liveEnabled())return accountResponse({error:'الخدمة غير مفعّلة'},503);return signMediaUpload(req)}
