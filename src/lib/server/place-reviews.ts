import 'server-only';
import {createClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {providerFetch} from './provider-fetch';
import {productionRuntime} from './environment-gate';

// Anonymous server client for public review/report RPCs. The RPCs are
// SECURITY DEFINER and re-check that the place is published, so the
// publishable key alone cannot touch drafts or unpublished places.
export function publicClient() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
    global: {fetch: providerFetch},
  });
}

export type PlaceReview = { id: string; author_name: string; rating: number; comment: string; created_at: string };
export type PlaceReviewsData = { average: number | null; count: number; reviews: PlaceReview[] };

const EMPTY: PlaceReviewsData = {average: null, count: 0, reviews: []};

const payload = z.object({
  average: z.number().nullable(),
  count: z.number().int().min(0),
  reviews: z.array(z.object({
    id: z.string().uuid(),
    author_name: z.string(),
    rating: z.number().int().min(1).max(5),
    comment: z.string(),
    created_at: z.string(),
  })).max(50),
});

// Aggregate ratings for every published place in one call (cards need
// "★ 4.7 · 3 تقييمات" without an RPC per card). Aggregates only.
const ratingsPayload=z.record(z.string(),z.object({average:z.number().nullable(),count:z.number().int().min(0)}));
export type PlaceRatings=Record<string,{average:number|null;count:number}>;
export async function readPlaceRatings():Promise<PlaceRatings>{
 if(!productionRuntime()||!process.env.SUPABASE_PUBLISHABLE_KEY)return {};
 try{
  const url=new URL(process.env.SUPABASE_URL||'');
  if(url.protocol!=='https:'||!/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname))return {};
  const {data,error}=await publicClient().rpc('yn_place_ratings');
  if(error)return {};
  const parsed=ratingsPayload.safeParse(data);
  return parsed.success?parsed.data:{};
 }catch{return {}}
}

export async function readPlaceReviews(placeId: string): Promise<PlaceReviewsData> {
  if (!productionRuntime() || !process.env.SUPABASE_PUBLISHABLE_KEY) return EMPTY;
  try {
    const url = new URL(process.env.SUPABASE_URL || '');
    if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname)) return EMPTY;
    const {data, error} = await publicClient().rpc('yn_place_reviews', {p_place_id: placeId});
    if (error) return EMPTY;
    return payload.parse(data);
  } catch {
    return EMPTY;
  }
}
