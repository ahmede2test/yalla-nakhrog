import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import DemoAccount from '@/components/DemoAccount';
import Account from '@/components/Account';
import {stagingLoginEnabled,stagingLoginCaptchaRequired,registrationEnabled} from '@/lib/server/drafts';
import {journeyPreviewEnabled} from '@/lib/server/journey';
import {localCandidateAuthEnabled} from '@/lib/server/local-candidate-auth-gate.cjs';
import {liveEnabled} from '@/lib/server/live';
export const dynamic='force-dynamic';
export default function Page(){
 if(liveEnabled()){
  const captchaOn=process.env.SUPABASE_CAPTCHA_ENFORCED==='true'&&!!process.env.TURNSTILE_SITE_KEY;
  return <><SiteHeader realCatalog/><Account loginEnabled signupEnabled={process.env.ACCOUNT_SIGNUP_ENABLED==='true'} sessionBackend="account" loginCaptchaRequired={captchaOn} captchaSiteKey={captchaOn?process.env.TURNSTILE_SITE_KEY:undefined}/></>;
 }
 return <><SiteHeader/>{productionRuntime()?<ServiceNotReady title="الحسابات غير متاحة حاليًا" description="دخول الحسابات لسه تحت التجهيز."/>:journeyPreviewEnabled()?<Account loginEnabled={stagingLoginEnabled()} loginCaptchaRequired={stagingLoginCaptchaRequired()} signupEnabled={registrationEnabled()} localCandidatePassword={localCandidateAuthEnabled(process.env)} captchaSiteKey={(registrationEnabled()||(stagingLoginCaptchaRequired()&&stagingLoginEnabled()))?process.env.TURNSTILE_SITE_KEY:undefined}/>:<DemoAccount/>}</>;
}
