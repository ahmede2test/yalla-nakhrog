import type { NextConfig } from 'next';
const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{source: '/:path*', headers: [
      // Demo examples must not appear as real listings in search engines.
      {key:'X-Robots-Tag', value:'noindex, nofollow'},
      {key:'X-Content-Type-Options', value:'nosniff'},
      {key:'Referrer-Policy', value:'strict-origin-when-cross-origin'},
      {key:'Permissions-Policy', value:'camera=(), microphone=(), payment=()'},
    ]}, {source:'/account/recovery',headers:[{key:'Cache-Control',value:'private, no-store, max-age=0'},{key:'Referrer-Policy',value:'no-referrer'}]}];
  },
};
export default config;
