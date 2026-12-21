import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import Account from '@/components/Account';
import {stageAuthEnabled,registrationEnabled} from '@/lib/server/drafts';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'حسابك | يلا نخرج',robots:{index:false,follow:false}};
export default function AccountPage(){return <><SiteHeader/><Account loginEnabled={stageAuthEnabled()} signupEnabled={registrationEnabled()}/></>}
