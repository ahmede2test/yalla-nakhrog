import {NextRequest} from 'next/server';
import {liveEnabled} from '@/lib/server/live';
import {accountResponse} from '@/lib/server/account-session-client';
import {claimInfoRoute} from '@/lib/server/closing-package';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function GET(req:NextRequest,{params}:Context){if(!liveEnabled())return accountResponse({info:null},503);return claimInfoRoute(req,(await params).id)}
