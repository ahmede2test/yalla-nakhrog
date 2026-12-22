import SiteHeader from '@/components/SiteHeader';
import DemoAccount from '@/components/DemoAccount';
import Account from '@/components/Account';
import {stageAuthEnabled} from '@/lib/server/drafts';
import {journeyPreviewEnabled} from '@/lib/server/journey';
export const dynamic='force-dynamic';
export default function Page(){return <><SiteHeader/>{journeyPreviewEnabled()?<Account loginEnabled={stageAuthEnabled()} signupEnabled={false}/>:<DemoAccount/>}</>}
