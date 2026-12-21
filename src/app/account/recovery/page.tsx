import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import AccountRecovery from '@/components/AccountRecovery';
import {stageAuthEnabled} from '@/lib/server/drafts';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'استعادة كلمة السر | يلا نخرج',robots:{index:false,follow:false}};
export default function Page(){const enabled=stageAuthEnabled();return <><SiteHeader/><AccountRecovery enabled={enabled} supabaseUrl={enabled?process.env.SUPABASE_URL!:''} publishableKey={enabled?process.env.SUPABASE_PUBLISHABLE_KEY!:''}/></>}
