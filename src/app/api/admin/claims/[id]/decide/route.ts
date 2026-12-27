import {NextRequest} from 'next/server';
import {liveEnabled} from '@/lib/server/live';
import {accountResponse} from '@/lib/server/account-session-client';
import {adminClaimDecideRoute} from '@/lib/server/closing-package';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function POST(req:NextRequest,{params}:Context){if(!liveEnabled())return accountResponse({error:'الخدمة غير مفعّلة'},503);return adminClaimDecideRoute(req,(await params).id)}
