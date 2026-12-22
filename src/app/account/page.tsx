import SiteHeader from '@/components/SiteHeader';
import DemoAccount from '@/components/DemoAccount';
import Account from '@/components/Account';
import {stageAuthEnabled,registrationEnabled} from '@/lib/server/drafts';
import {journeyPreviewEnabled} from '@/lib/server/journey';
export const dynamic='force-dynamic';
export default function Page(){return <><SiteHeader/>{journeyPreviewEnabled()?<Account loginEnabled={stageAuthEnabled()} signupEnabled={registrationEnabled()} captchaSiteKey={registrationEnabled()?process.env.TURNSTILE_SITE_KEY:undefined}/>:<DemoAccount/>}</>}
