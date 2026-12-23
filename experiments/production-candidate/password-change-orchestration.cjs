'use strict';
// EXPERIMENT ONLY: local fixture route only, never a real Supabase project. The caller must derive
// principal from a verified server-side session, protect against CSRF/abuse and
// supply independently audited provider/database adapters. The provider adapter
// MUST authenticate directly with the provider and verify the returned user and
// signed token; it must NOT accept a caller-supplied session or session_id.
// The provider MUST require and check current_password on the password update
// itself; the separate sign-in is not an atomic substitute. Real provider
// concurrency semantics still need review and testing.
// The finalize adapter MUST atomically bind that newly authenticated provider
// session and CAS-unlock only the expected password generation. A truthy stub
// or a successful HTTP response alone is NOT evidence that these steps occurred.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function changeRequiredPassword({principal,currentPassword,newPassword},deps){
 if(!principal || typeof principal.userId!=='string' || !uuid.test(principal.userId) || typeof principal.email!=='string' || !principal.email || principal.email.length>254)
  return {status:401,error:'NOT_AUTHENTICATED'};
 if(typeof currentPassword!=='string' || !currentPassword || currentPassword.length>128 || typeof newPassword!=='string' || newPassword.length<12 || newPassword.length>72 || newPassword===currentPassword)
  return {status:400,error:'INVALID_PASSWORD'};
 if(!deps || ['readGate','authenticate','updatePassword','databaseTime','finalize'].some(name=>typeof deps[name]!=='function'))
  return {status:503,error:'UNAVAILABLE'};
 let updateAttempted=false;
 try{
  const gate=await deps.readGate(principal.userId);
  if(!gate || gate.mustChange!==true || !Number.isSafeInteger(gate.generation) || gate.generation<1 || gate.generation>=Number.MAX_SAFE_INTEGER)
   return {status:409,error:'GATE_UNAVAILABLE'};
  // Authenticating a password is server-to-provider, never a client assertion.
  const current=await deps.authenticate(principal.email,currentPassword);
  if(!current || current.userId!==principal.userId)return {status:401,error:'CURRENT_PASSWORD_INVALID'};
  updateAttempted=true; // A timeout may occur after the provider changed it.
  const changed=await deps.updatePassword(current,currentPassword,newPassword);
  if(changed!==true)return {status:503,error:'CHANGE_UNCONFIRMED'};
  // Capture DB time BEFORE the second provider authentication. No timestamp
  // or session identity supplied by the browser may reach the binder.
  const loginStartedAt=await deps.databaseTime();
  if(!loginStartedAt || typeof loginStartedAt!=='object')return {status:503,error:'CHANGE_UNCONFIRMED'};
  const fresh=await deps.authenticate(principal.email,newPassword);
  if(!fresh || fresh.userId!==principal.userId || typeof fresh.sessionId!=='string' || !uuid.test(fresh.sessionId))
   return {status:503,error:'CHANGE_UNCONFIRMED'};
  const opened=await deps.finalize({userId:principal.userId,session:fresh,expectedGeneration:gate.generation+1,loginStartedAt});
  if(opened!==true)return {status:503,error:'CHANGE_UNCONFIRMED'};
  // Never return provider tokens, credentials or the privileged session object.
  return {status:200,result:'CHANGED_SIGN_IN_AGAIN'};
 }catch{
  // Failure after requesting an update is ambiguous: the password might have
  // changed. Do not claim rollback or automatically retry with another value.
  return {status:503,error:updateAttempted?'CHANGE_UNCONFIRMED':'UNAVAILABLE'};
 }
}
module.exports={changeRequiredPassword};
