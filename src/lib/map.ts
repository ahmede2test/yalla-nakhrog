/** This is a public browser key, restricted by allowed HTTP referrers in MapTiler. */
export const mapTilerKey = (process.env.NEXT_PUBLIC_MAPTILER_KEY || '').trim();
export const mapAvailable = Boolean(mapTilerKey);
