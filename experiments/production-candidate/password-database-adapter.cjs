'use strict';
// EXPERIMENT ONLY. Local fixture route only; no real DB connection, service role or production
// authorization is supplied. The caller must use an audited server-only DB
// connection with verified TLS and strictly reviewed privileges, and construct
// this adapter per request with the same provider adapter used for authentication.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function makePasswordDatabaseAdapter({query,provider}){
 if(typeof query!=='function'||!provider||typeof provider.isAuthenticatedSession!=='function')throw Error('INVALID_CONFIG');
 const starts=new WeakMap();
 async function readGate(userId){
  if(typeof userId!=='string'||!uuid.test(userId))return null;
  const result=await query('select must_change,password_generation::text as generation from yn_owner_candidate.password_gate where user_id=$1::uuid',[userId]);
  if(!result||!Array.isArray(result.rows)||result.rows.length!==1)return null;
  const row=result.rows[0],raw=String(row.generation);
  if(typeof row.must_change!=='boolean'||!/^\d+$/.test(raw))return null;
  const generation=Number(raw);if(!Number.isSafeInteger(generation)||generation<1)return null;
  return {mustChange:row.must_change,generation};
 }
 async function databaseTime(){
  const result=await query('select clock_timestamp()::text as started_at',[]);
  const time=result?.rows?.[0]?.started_at;
  if(typeof time!=='string'||!time||time.length>100)throw Error('INVALID_DATABASE_TIME');
  // Opaque, request-local capability: never trust a time sent by a client.
  const capability=Object.freeze({});starts.set(capability,time);return capability;
 }
 async function finalize({userId,session,expectedGeneration,loginStartedAt}){
  if(typeof userId!=='string'||!uuid.test(userId)||!session||typeof session!=='object'||!provider.isAuthenticatedSession(session)||session.userId!==userId||typeof session.sessionId!=='string'||!uuid.test(session.sessionId)||!Number.isSafeInteger(expectedGeneration)||expectedGeneration<2||!loginStartedAt||typeof loginStartedAt!=='object')return false;
  const time=starts.get(loginStartedAt);if(!time)return false;
  // Consume before any I/O. A network failure may occur after commit; do not
  // blindly retry or assume the change rolled back.
  starts.delete(loginStartedAt);
  const result=await query('select yn_owner_candidate.candidate_finalize_password_change($1::uuid,$2::uuid,$3::timestamptz,$4::bigint) as ok',[userId,session.sessionId,time,expectedGeneration]);
  return result?.rows?.length===1&&result.rows[0].ok===true;
 }
 return {readGate,databaseTime,finalize};
}
module.exports={makePasswordDatabaseAdapter};
