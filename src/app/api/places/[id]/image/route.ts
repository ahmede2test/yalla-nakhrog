import {NextRequest} from 'next/server';
import {placeImageResponse} from '@/lib/server/live-images';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function GET(req:NextRequest,{params}:Context){const q=req.nextUrl.searchParams;return placeImageResponse((await params).id,q.get('n'),q.get('w'))}
