'use strict';
const {validNewPassword}=require('../../src/lib/new-password.cjs');
// LOCAL EXPERIMENT ONLY. Not imported by app routes; never use real credentials.
// The provider must enforce the old password atomically on update, verify the
// authenticated user's claims, and issue a genuinely fresh session. Database
// and caller identity must be independently trustworthy. None is established.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function makeObservedDatabaseAdapter({query,provider}){
 if(typeof query!=='function'||!provider||typeof provider.isAuthenticatedSession!=='function')throw Error('INVALID_CONFIG');
 const starts=new WeakMap();
 async function readGate(id){
  if(typeof id!=='string'||!uuid.test(id))return null;
  const r=await query('select must_change,pw_version from app.accounts where user_id=$1::uuid',[id]);
  if(r?.rows?.length!==1)return null;
  const row=r.rows[0];if(typeof row.must_change!=='boolean'||!Number.isInteger(row.pw_version)||row.pw_version<0||row.pw_version>=2147483647)return null;
  return {mustChange:row.must_change,version:row.pw_version};
 }
 async function databaseTime(){
  const r=await query('select clock_timestamp()::text as started_at',[]),time=r?.rows?.[0]?.started_at;
  if(typeof time!=='string'||!time||time.length>100)throw Error('INVALID_TIME');
  const cap=Object.freeze({});starts.set(cap,time);return cap;
 }
 async function finalize({userId,session,expectedVersion,loginStartedAt}){
  if(typeof userId!=='string'||!uuid.test(userId)||!session||typeof session!=='object'||!provider.isAuthenticatedSession(session)||session.userId!==userId||typeof session.sessionId!=='string'||!uuid.test(session.sessionId)||!Number.isInteger(expectedVersion)||expectedVersion<1||expectedVersion>2147483647||!loginStartedAt||typeof loginStartedAt!=='object')return false;
  const time=starts.get(loginStartedAt);if(!time)return false;starts.delete(loginStartedAt);
  const r=await query('select app.experimental_finalize_password($1::uuid,$2::uuid,$3::timestamptz,$4::integer) as ok',[userId,session.sessionId,time,expectedVersion]);
  return r?.rows?.length===1&&r.rows[0].ok===true;
 }
 return {readGate,databaseTime,finalize};
}
async function changeObservedPassword({principal,currentPassword,newPassword},deps){
 if(!principal||typeof principal.userId!=='string'||!uuid.test(principal.userId)||typeof principal.email!=='string'||!principal.email||principal.email.length>254)return {status:401,error:'NOT_AUTHENTICATED'};
 if(typeof currentPassword!=='string'||!currentPassword||currentPassword.length>128||!validNewPassword(newPassword)||newPassword===currentPassword)return {status:400,error:'INVALID_PASSWORD'};
 if(!deps||['readGate','authenticate','updatePassword','databaseTime','finalize','isAuthenticatedSession'].some(k=>typeof deps[k]!=='function'))return {status:503,error:'UNAVAILABLE'};
 let attempted=false;
 try{
  const gate=await deps.readGate(principal.userId);
  if(!gate||gate.mustChange!==true||!Number.isInteger(gate.version)||gate.version<0||gate.version>=2147483647)return {status:409,error:'GATE_UNAVAILABLE'};
  const current=await deps.authenticate(principal.email,currentPassword);
  if(!current||!deps.isAuthenticatedSession(current)||current.userId!==principal.userId)return {status:401,error:'CURRENT_PASSWORD_INVALID'};
  attempted=true;
  if(await deps.updatePassword(current,currentPassword,newPassword)!==true)return {status:503,error:'CHANGE_UNCONFIRMED'};
  const started=await deps.databaseTime();
  const fresh=await deps.authenticate(principal.email,newPassword);
  if(!fresh||!deps.isAuthenticatedSession(fresh)||fresh.userId!==principal.userId)return {status:503,error:'CHANGE_UNCONFIRMED'};
  if(await deps.finalize({userId:principal.userId,session:fresh,loginStartedAt:started,expectedVersion:gate.version+1})!==true)return {status:503,error:'CHANGE_UNCONFIRMED'};
  return {status:200,result:'CHANGED_SIGN_IN_AGAIN'};
 }catch{return {status:503,error:attempted?'CHANGE_UNCONFIRMED':'UNAVAILABLE'}}
}
module.exports={makeObservedDatabaseAdapter,changeObservedPassword};
