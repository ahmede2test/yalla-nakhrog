import SiteHeader from '@/components/SiteHeader';
import OwnerPlanCTA from '@/components/OwnerPlanCTA';
import {readSitePhone} from '@/lib/server/site-settings';
import Link from 'next/link';
import {SITE_WHATSAPP} from '@/lib/site-contact';

import type {Metadata} from 'next';
export const metadata:Metadata={title:'لوحة صاحب المكان | يلا نخرج',description:'لوحة متابعة مكانك في يلا نخرج: الصور والمواعيد والعروض وحالة المراجعة قبل النشر.',robots:{index:false,follow:false},alternates:{canonical:'/owner'},openGraph:{type:'website',locale:'ar_EG',url:'/owner',siteName:'يلا نخرج',title:'لوحة صاحب المكان | يلا نخرج',description:'لوحة متابعة مكانك في يلا نخرج قبل النشر.'}};
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import DemoDashboard from '@/components/DemoDashboard';
import OwnerWorkspace from '@/components/OwnerWorkspace';
import CsvImport from '@/components/CsvImport';
import {enabled} from '@/lib/server/drafts';
import {reviewEnabled} from '@/lib/server/reviews';
import {observedJourneyEnabled} from '@/lib/server/observed-journey';
import {ownerPublicationEnabled} from '@/lib/server/owner-publication';
import {jwtImagesEnabled} from '@/lib/server/jwt-images';
import {journeyPreviewEnabled} from '@/lib/server/journey';
import {jwtJourneyEnabled} from '@/lib/server/jwt-journey';
import {liveEnabled} from '@/lib/server/live';
export const dynamic='force-dynamic';
export default async function Page(){
 const sitePhone = await readSitePhone();
 if(liveEnabled())return <><SiteHeader realCatalog/><div style={{maxWidth:900,margin:'16px auto 0',padding:'0 14px'}}><OwnerPlanCTA phone={sitePhone}/></div><OwnerWorkspace sixFieldMode approvalsPublish softDeleteEnabled publicationsEnabled imagesEnabled enabled sessionPath="/api/account/session" live/><CsvImport/></>;
 return <><SiteHeader/>{productionRuntime()?<ServiceNotReady title="إضافة الأماكن غير متاحة حاليًا" description="خدمة أصحاب الأماكن لسه تحت التجهيز."/>:journeyPreviewEnabled()?<OwnerWorkspace sixFieldMode={observedJourneyEnabled()} approvalsPublish={observedJourneyEnabled()} softDeleteEnabled={jwtJourneyEnabled()||observedJourneyEnabled()} enabled={enabled()&&reviewEnabled()} imagesEnabled={!observedJourneyEnabled()&&jwtImagesEnabled()} extrasEnabled={false} publicationsEnabled={!observedJourneyEnabled()&&ownerPublicationEnabled()}/>:<DemoDashboard/>}</>;
}
