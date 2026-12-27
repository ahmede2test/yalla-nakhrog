// Lightweight in-memory IP rate limiter for abuse-prone API routes.
// Serverless note: buckets live per instance, so this complements (not
// replaces) the per-user limits enforced inside the database RPCs and
// Supabase Auth. It cheaply sheds floods before any DB/session work.
const buckets = new Map<string, { count: number; reset: number }>();

export function clientIp(req: Request): string {
  const fwd = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  return fwd || req.headers.get('x-real-ip') || 'unknown';
}

export function rateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.reset < now) {
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    }
    buckets.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  bucket.count += 1;
  return bucket.count > limit;
}
