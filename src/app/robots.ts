import type { MetadataRoute } from 'next';

const SITE_URL = 'https://yalla-nakhrog.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/account', '/owner', '/owner-place', '/favorites', '/api/', '/workspace-demo', '/editorial-test', '/review-test'],
      },
    ],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/sitemap-static.xml`],
    host: SITE_URL,
  };
}
