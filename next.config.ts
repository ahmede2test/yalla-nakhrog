import type { NextConfig } from 'next';
const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Showcase display photos are read from disk by the place-image API
  // fallback; public assets are not traced into functions by default.
  outputFileTracingIncludes: {
    '/api/places/[id]/image': ['./public/images/cafe.webp', './public/images/cafe-2.webp', './public/images/cafe-3.webp', './public/images/restaurant.webp', './public/images/restaurant-2.webp', './public/images/restaurant-3.webp', './public/images/fun.webp', './public/images/fun-2.webp', './public/images/fun-3.webp'],
  },
  async headers() {
    const noindex = [{key:'X-Robots-Tag', value:'noindex, nofollow'}];
    const isProd = process.env.NODE_ENV === 'production';
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" + (isProd ? '' : " 'unsafe-eval'") + " https://hcaptcha.com https://*.hcaptcha.com https://vercel.live",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.supabase.co https://api.maptiler.com https://*.maptiler.com https://tile.openstreetmap.org",
      "media-src 'self' blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.maptiler.com https://router.project-osrm.org https://nominatim.openstreetmap.org https://api.hcaptcha.com https://vercel.live wss://vercel.live" + (isProd ? '' : ' ws://localhost:* http://localhost:*'),
      "frame-src 'self' https://hcaptcha.com https://*.hcaptcha.com https://www.youtube-nocookie.com https://player.vimeo.com https://vercel.live",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join('; ');
    return [
      {source: '/:path*', headers: [
        {key:'X-Content-Type-Options', value:'nosniff'},
        {key:'Referrer-Policy', value:'strict-origin-when-cross-origin'},
        {key:'Permissions-Policy', value:'camera=(), microphone=(), geolocation=(self), payment=()'},
        {key:'Content-Security-Policy', value:csp},
        {key:'Strict-Transport-Security', value:'max-age=63072000; includeSubDomains'},
      ]},
      // Public guide pages are indexable for Google/search after the owner-
      // approved launch. Demo, test and private/account surfaces stay out.
      {source: '/workspace-demo', headers: noindex},
      {source: '/editorial-test', headers: noindex},
      {source: '/review-test', headers: noindex},
      {source: '/place/:path*', headers: noindex},
      {source: '/account', headers: noindex},
      {source: '/account/:path*', headers: noindex},
      {source: '/owner', headers: noindex},
      {source: '/owner/:path*', headers: noindex},
      {source: '/admin', headers: noindex},
      {source: '/admin/:path*', headers: noindex},
      {source: '/account/recovery', headers: [{key:'Cache-Control', value:'private, no-store, max-age=0'}, {key:'Referrer-Policy', value:'no-referrer'}]},
    ];
  },
};
export default config;
