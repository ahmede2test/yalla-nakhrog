import SiteHeader from '@/components/SiteHeader';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'حسابي | يلا نخرج',description:'سجّل دخولك في يلا نخرج عشان تحفظ أماكنك المفضلة وتتابع أماكنك وأماكن الخروجات في شبين الكوم.',robots:{index:false,follow:false},alternates:{canonical:'/account'},openGraph:{type:'website',locale:'ar_EG',url:'/account',siteName:'يلا نخرج',title:'حسابي | يلا نخرج',description:'سجّل دخولك في يلا نخرج عشان تحفظ أماكنك المفضلة وتتابع أماكنك.'}};
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import DemoAccount from '@/components/DemoAccount';
import Account from '@/components/Account';
import GoogleSignIn from '@/components/GoogleSignIn';
import {stagingLoginEnabled,stagingLoginCaptchaRequired,registrationEnabled} from '@/lib/server/drafts';
import {journeyPreviewEnabled} from '@/lib/server/journey';
import {localCandidateAuthEnabled} from '@/lib/server/local-candidate-auth-gate.cjs';
import {liveEnabled} from '@/lib/server/live';
export const dynamic='force-dynamic';
export default function Page(){
 if(liveEnabled()){
  const captchaOn=process.env.SUPABASE_CAPTCHA_ENFORCED==='true'&&!!process.env.TURNSTILE_SITE_KEY;
  return <><SiteHeader realCatalog/><div className="auth-google-top"><div className="ag-inner"><GoogleSignIn/><div className="ag-or"><span>أو كمّل بالبريد وكلمة السر</span></div></div></div><Account loginEnabled signupEnabled={process.env.ACCOUNT_SIGNUP_ENABLED==='true'} sessionBackend="account" loginCaptchaRequired={captchaOn} captchaSiteKey={captchaOn?process.env.TURNSTILE_SITE_KEY:undefined}/></>;
 }
 return <><SiteHeader/>{productionRuntime()?<ServiceNotReady title="الحسابات غير متاحة حاليًا" description="دخول الحسابات لسه تحت التجهيز."/>:journeyPreviewEnabled()?<Account loginEnabled={stagingLoginEnabled()} loginCaptchaRequired={stagingLoginCaptchaRequired()} signupEnabled={registrationEnabled()} localCandidatePassword={localCandidateAuthEnabled(process.env)} captchaSiteKey={(registrationEnabled()||(stagingLoginCaptchaRequired()&&stagingLoginEnabled()))?process.env.TURNSTILE_SITE_KEY:undefined}/>:<DemoAccount/>}</>;
}
