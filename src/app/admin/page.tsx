import {observedJourneyEnabled} from '@/lib/server/observed-journey';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'لوحة الإدارة | يلا نخرج',description:'لوحة إدارة محتوى يلا نخرج ومراجعة الأماكن قبل نشرها في الدليل.',robots:{index:false,follow:false},alternates:{canonical:'/admin'},openGraph:{type:'website',locale:'ar_EG',url:'/admin',siteName:'يلا نخرج',title:'لوحة الإدارة | يلا نخرج',description:'لوحة إدارة محتوى يلا نخرج ومراجعة الأماكن قبل النشر.'}};
import {stagingLoginCaptchaRequired} from '@/lib/server/drafts';
import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import DemoDashboard from '@/components/DemoDashboard';
import ReviewTest from '@/components/ReviewTest';
import AdminReports from '@/components/AdminReports';
import {ownerPublicationEnabled} from '@/lib/server/owner-publication';
import {journeyPreviewEnabled} from '@/lib/server/journey';
import {liveEnabled} from '@/lib/server/live';
export const dynamic='force-dynamic';
export default function Page(){
 if(liveEnabled())return <><SiteHeader realCatalog/><ReviewTest sixFieldMode captchaLoginViaAccount publishesApprovals sessionPath="/api/account/session" live/><AdminReports/></>;
 return <><SiteHeader/>{productionRuntime()?<ServiceNotReady title="لوحة المراجعة غير متاحة حاليًا" description="لوحة المراجعة لسه تحت التجهيز."/>:journeyPreviewEnabled()?<ReviewTest sixFieldMode={observedJourneyEnabled()} captchaLoginViaAccount={stagingLoginCaptchaRequired()} publishesApprovals={ownerPublicationEnabled()||observedJourneyEnabled()} csvPreviewEnabled={process.env.CSV_REVIEW_PREVIEW_ENABLED==='true'}/>:<DemoDashboard admin/>}</>;
}
