import {jwtJourneyEnabled} from '@/lib/server/jwt-journey';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'ضيف مكانك | يلا نخرج',description:'املا بيانات مكانك — الاسم والعنوان والمواعيد والصور — وابعته للمراجعة عشان يظهر في دليل يلا نخرج بشبين الكوم.',alternates:{canonical:'/add-place/form'},openGraph:{type:'website',locale:'ar_EG',url:'/add-place/form',siteName:'يلا نخرج',title:'ضيف مكانك | يلا نخرج',description:'ضيف مكانك في شبين الكوم وابعته للمراجعة عشان يظهر في دليل يلا نخرج.'}};
import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import AddPlaceForm from '@/components/AddPlaceForm';
import OwnerWorkspace from '@/components/OwnerWorkspace';
import CsvImport from '@/components/CsvImport';
import {enabled} from '@/lib/server/drafts';
import {reviewEnabled} from '@/lib/server/reviews';
import {ownerPublicationEnabled} from '@/lib/server/owner-publication';
import {jwtImagesEnabled} from '@/lib/server/jwt-images';
import {journeyPreviewEnabled} from '@/lib/server/journey';
import {liveEnabled} from '@/lib/server/live';
export const dynamic='force-dynamic';
export default function Page(){
 if(liveEnabled())return <><SiteHeader realCatalog/><OwnerWorkspace sixFieldMode approvalsPublish softDeleteEnabled publicationsEnabled enabled sessionPath="/api/account/session" live/><CsvImport/></>;
 return <><SiteHeader/>{productionRuntime()?<ServiceNotReady title="إضافة الأماكن غير متاحة حاليًا" description="خدمة أصحاب الأماكن لسه تحت التجهيز."/>:journeyPreviewEnabled()?<OwnerWorkspace softDeleteEnabled={jwtJourneyEnabled()} enabled={enabled()&&reviewEnabled()} imagesEnabled={jwtImagesEnabled()} extrasEnabled={false} publicationsEnabled={ownerPublicationEnabled()}/>:<AddPlaceForm/>}</>;
}
