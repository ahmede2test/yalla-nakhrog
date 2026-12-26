import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
import AccountRecovery from '@/components/AccountRecovery';
import {liveEnabled} from '@/lib/server/live';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'استعادة كلمة السر | يلا نخرج',robots:{index:false,follow:false}};
export default function Page(){
 const url=process.env.SUPABASE_URL||'',key=process.env.SUPABASE_PUBLISHABLE_KEY||'';
 if(liveEnabled()&&url&&key)return <><SiteHeader realCatalog/><AccountRecovery enabled supabaseUrl={url} publishableKey={key}/></>;
 return <><SiteHeader/><ServiceNotReady title="استعادة كلمة السر غير متاحة حاليًا" description="تواصل مع مسؤول التجربة؛ الاستعادة اليدوية لسه تحت التجهيز."/></>;
}
