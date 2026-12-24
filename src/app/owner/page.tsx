import {observedJourneyEnabled} from '@/lib/server/observed-journey';
import {jwtJourneyEnabled} from '@/lib/server/jwt-journey';
import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import DemoDashboard from '@/components/DemoDashboard';
import OwnerWorkspace from '@/components/OwnerWorkspace';
import {enabled} from '@/lib/server/drafts';
import {reviewEnabled} from '@/lib/server/reviews';
import {ownerPublicationEnabled} from '@/lib/server/owner-publication';
import {jwtImagesEnabled} from '@/lib/server/jwt-images';
import {journeyPreviewEnabled} from '@/lib/server/journey';
export const dynamic='force-dynamic';
export default function Page(){return <><SiteHeader/>{productionRuntime()?<ServiceNotReady title="إضافة الأماكن غير متاحة حاليًا" description="خدمة أصحاب الأماكن لسه تحت التجهيز."/>:journeyPreviewEnabled()?<OwnerWorkspace sixFieldMode={observedJourneyEnabled()} approvalsPublish={observedJourneyEnabled()} softDeleteEnabled={jwtJourneyEnabled()||observedJourneyEnabled()} enabled={enabled()&&reviewEnabled()} imagesEnabled={!observedJourneyEnabled()&&jwtImagesEnabled()} extrasEnabled={false} publicationsEnabled={!observedJourneyEnabled()&&ownerPublicationEnabled()}/>:<DemoDashboard/>}</>}
