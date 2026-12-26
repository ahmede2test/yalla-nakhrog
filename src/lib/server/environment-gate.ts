import 'server-only';
// Preview is intentionally distinct from public production. An unclassified
// production build is treated as production, not silently as a test server.
export function productionRuntime(){
 return process.env.VERCEL_ENV==='production'||(process.env.NODE_ENV==='production'&&process.env.VERCEL_ENV!=='preview');
}
