import { sitemapHeaders, xmlPrefix } from '@/lib/server/sitemap';

export const dynamic = 'force-dynamic';

const PATHS = ['/', '/explore', '/catalog', '/guide', '/about', '/add-place', '/contact', '/privacy', '/terms', '/advertise', '/recommendations', '/packages'];

function origin() {
  const value = process.env.SITEMAP_ORIGIN;
  if (value) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'https:' && parsed.pathname === '/') return parsed.origin;
    } catch {
      // Fall through to the production origin below.
    }
  }
  return 'https://yalla-nakhrog.vercel.app';
}

export async function GET() {
  const base = origin();
  const entries = PATHS.map((path) => `<url><loc>${base}${path}</loc></url>`).join('');
  return new Response(`${xmlPrefix}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`, { headers: sitemapHeaders });
}
