import {NextRequest} from 'next/server';
import {liveSubmissionImage} from '@/lib/server/live-images';
export const runtime='nodejs';export const dynamic='force-dynamic';
type Context={params:Promise<{submissionId:string}>};
export async function GET(req:NextRequest,{params}:Context){return liveSubmissionImage(req,(await params).submissionId,req.nextUrl.searchParams.get('n'))}
