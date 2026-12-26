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
