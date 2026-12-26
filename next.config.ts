import type { NextConfig } from 'next';
const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    const noindex = [{key:'X-Robots-Tag', value:'noindex, nofollow'}];
    return [
      {source: '/:path*', headers: [
        {key:'X-Content-Type-Options', value:'nosniff'},
        {key:'Referrer-Policy', value:'strict-origin-when-cross-origin'},
        {key:'Permissions-Policy', value:'camera=(), microphone=(), payment=()'},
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
