import {observedJourneyEnabled} from '@/lib/server/observed-journey';
import {stagingLoginCaptchaRequired} from '@/lib/server/drafts';
import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import DemoDashboard from '@/components/DemoDashboard';
import ReviewTest from '@/components/ReviewTest';
import {ownerPublicationEnabled} from '@/lib/server/owner-publication';
import {journeyPreviewEnabled} from '@/lib/server/journey';
export const dynamic='force-dynamic';
export default function Page(){return <><SiteHeader/>{productionRuntime()?<ServiceNotReady title="لوحة المراجعة غير متاحة حاليًا" description="لوحة المراجعة لسه تحت التجهيز."/>:journeyPreviewEnabled()?<ReviewTest sixFieldMode={observedJourneyEnabled()} captchaLoginViaAccount={stagingLoginCaptchaRequired()} publishesApprovals={ownerPublicationEnabled()||observedJourneyEnabled()} csvPreviewEnabled={!observedJourneyEnabled()&&process.env.CSV_REVIEW_PREVIEW_ENABLED==='true'}/>:<DemoDashboard admin/>}</>}
