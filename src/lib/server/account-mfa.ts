import 'server-only';
import {NextRequest} from 'next/server';
import {accountClient,accountConfiguration,freshSession} from './account-session-client';

// Shared session loader for the MFA endpoints. Uses the same HttpOnly
// cookie session as the account routes; every MFA operation re-verifies
// the user against the provider first.
export async function mfaSession(req:NextRequest){
 const config=accountConfiguration(req);
 if(!config)return {ok:false as const,status:503,error:'الخدمة غير متاحة'};
 if(req.headers.get('origin')!==config.origin)return {ok:false as const,status:403,error:'الطلب غير مسموح'};
 try{
  const {client,updates}=accountClient(req,config);
  const fresh=await freshSession(client);
  if(!fresh)return {ok:false as const,status:401,error:'يلزم تسجيل الدخول'};
  const checked=await client.auth.getUser(fresh.access_token);
  if(checked.error||!checked.data.user)return {ok:false as const,status:401,error:'يلزم تسجيل الدخول'};
  return {ok:true as const,client,updates,user:checked.data.user};
 }catch{return {ok:false as const,status:503,error:'الخدمة غير متاحة'}}
}

// True when the account has a verified factor but this session is only
// aal1, i.e. the user must complete the TOTP step-up before privileged
// account functions will accept the session.
export async function mfaStepUpRequired(client:ReturnType<typeof accountClient>['client']){
 try{
  const aal=await client.auth.mfa.getAuthenticatorAssuranceLevel();
  return !!aal.data&&aal.data.nextLevel==='aal2'&&aal.data.currentLevel==='aal1';
 }catch{return false}
}
