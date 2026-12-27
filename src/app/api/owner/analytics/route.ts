import {NextRequest} from 'next/server';
import {liveEnabled} from '@/lib/server/live';
import {accountResponse} from '@/lib/server/account-session-client';
import {ownerAnalyticsRoute} from '@/lib/server/closing-package';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(req:NextRequest){if(!liveEnabled())return accountResponse({error:'الخدمة غير مفعّلة'},503);return ownerAnalyticsRoute(req)}
