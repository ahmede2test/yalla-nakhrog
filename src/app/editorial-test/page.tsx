import {stagingLoginCaptchaRequired} from '@/lib/server/drafts';
import {notFound} from 'next/navigation';
import {productionRuntime} from '@/lib/server/environment-gate';
import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import EditorialTest from '@/components/EditorialTest';
export const metadata:Metadata={title:'إدارة أماكن الاختبار | يلا نخرج',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';
export default function Page(){if(productionRuntime())notFound();return <><SiteHeader/><EditorialTest captchaLoginViaAccount={stagingLoginCaptchaRequired()}/></>}
