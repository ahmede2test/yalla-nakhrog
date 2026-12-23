'use strict';
// Development fixtures only. This is NOT a production readiness check.
// Loopback alone does not prove a database is disposable; the operator must
// supply isolated fake Auth and an ephemeral fixture DB, never real accounts.
function localCandidateAuthEnabled(env){
 if(!env || env.NODE_ENV!=='development' || env.VERCEL_ENV!=='preview' || env.LOCAL_CANDIDATE_PASSWORD_ROUTE!=='true' || env.LOCAL_FIXTURES_ONLY!=='true' || env.LOCAL_FIXTURE_CURRENT_PASSWORD_REQUIRED!=='true')return false;
 try{
  const auth=new URL(env.SUPABASE_URL||''),db=new URL(env.DATABASE_URL||'');
  return auth.protocol==='https:'&&auth.hostname==='127.0.0.1'&&!auth.username&&!auth.password&&auth.pathname==='/'&&!auth.search&&!auth.hash
   && ['postgres:','postgresql:'].includes(db.protocol)&&db.hostname==='127.0.0.1'&&typeof env.SUPABASE_PUBLISHABLE_KEY==='string'&&env.SUPABASE_PUBLISHABLE_KEY.length>0;
 }catch{return false}
}
module.exports={localCandidateAuthEnabled};
