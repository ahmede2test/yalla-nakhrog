'use strict';
// EXPERIMENT ONLY. Routed solely to a guarded local fixture endpoint; not approved for real users.
// Provider MFA/CAPTCHA, current-password enforcement, timeout handling,
// production project configuration and session/version races require real tests.
const {createClient}=require('@supabase/supabase-js');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function makeSupabasePasswordAdapter({url,publishableKey,fetchFn=globalThis.fetch,takeCaptcha,providerCurrentPasswordEnforced}){
 const parsed=new URL(url);
 if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash||typeof publishableKey!=='string'||!publishableKey||typeof fetchFn!=='function'||typeof takeCaptcha!=='function'||providerCurrentPasswordEnforced!==true)throw Error('INVALID_CONFIG');
 // This boolean is only an operator assertion, NOT evidence of actual provider
 // configuration. Review and test the project before use. Adapter is per request.
 const origin=parsed.origin,issuer=origin+'/auth/v1',clients=new WeakMap(),usedCaptchas=new Set();
 async function authenticate(email,password){
  if(typeof email!=='string'||!email||typeof password!=='string'||!password)return null;
  // Each sign-in requires a fresh provider-validated challenge; the application
  // still needs a real UX for obtaining two independent challenge tokens.
  const captcha=await takeCaptcha();if(typeof captcha!=='string'||!captcha||captcha.length>2048||usedCaptchas.size>=2||usedCaptchas.has(captcha))return null;usedCaptchas.add(captcha);
  const client=createClient(origin,publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>{const target=new URL(typeof input==='string'?input:input.url);if(target.origin!==origin||!target.pathname.startsWith('/auth/v1/'))throw Error('INVALID_PROVIDER_ENDPOINT');return fetchFn(input,{...init,redirect:'error',signal:AbortSignal.timeout(5000)})}}});
  const {data,error}=await client.auth.signInWithPassword({email,password,options:{captchaToken:captcha}});
  const accessToken=data?.session?.access_token,userId=data?.user?.id;
  if(error||typeof accessToken!=='string'||typeof userId!=='string'||!uuid.test(userId))return null;
  // Use the established Supabase client to verify claims; never accept decoded
  // unverified JWT data from the browser. Check the project issuer and identity.
  const checked=await client.auth.getClaims(accessToken);
  const claims=checked.data?.claims;
  if(checked.error||!claims||claims.sub!==userId||claims.iss!==issuer||claims.aud!=='authenticated'||typeof claims.session_id!=='string'||!uuid.test(claims.session_id))return null;
  // The provider token and client remain server-side and cannot be recreated by
  // handing updatePassword a plain object with a user or session id.
  const session=Object.freeze({userId,sessionId:claims.session_id});clients.set(session,client);return session;
 }
 async function updatePassword(session,currentPassword,newPassword){
  const client=session&&clients.get(session);
  if(!client||typeof currentPassword!=='string'||!currentPassword||typeof newPassword!=='string'||!newPassword)return false;
  const {data,error}=await client.auth.updateUser({current_password:currentPassword,password:newPassword});
  return !error&&data?.user?.id===session.userId;
 }
 function isAuthenticatedSession(session){return !!session&&typeof session==='object'&&clients.has(session)}
 return {authenticate,updatePassword,isAuthenticatedSession};
}
module.exports={makeSupabasePasswordAdapter};
