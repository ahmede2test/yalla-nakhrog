import {NextRequest} from 'next/server';
import {placeMediaResponse} from '@/lib/server/place-media';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{id:string}>};
export async function GET(req:NextRequest,{params}:Context){return placeMediaResponse(req,(await params).id,'video')}
