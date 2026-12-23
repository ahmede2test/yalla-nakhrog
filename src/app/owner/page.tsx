import {jwtJourneyEnabled} from '@/lib/server/jwt-journey';
import SiteHeader from '@/components/SiteHeader';
import DemoDashboard from '@/components/DemoDashboard';
import OwnerWorkspace from '@/components/OwnerWorkspace';
import {enabled} from '@/lib/server/drafts';
import {reviewEnabled} from '@/lib/server/reviews';
import {ownerPublicationEnabled} from '@/lib/server/owner-publication';
import {jwtImagesEnabled} from '@/lib/server/jwt-images';
import {journeyPreviewEnabled} from '@/lib/server/journey';
export const dynamic='force-dynamic';
export default function Page(){return <><SiteHeader/>{journeyPreviewEnabled()?<OwnerWorkspace softDeleteEnabled={jwtJourneyEnabled()} enabled={enabled()&&reviewEnabled()} imagesEnabled={jwtImagesEnabled()} extrasEnabled={false} publicationsEnabled={ownerPublicationEnabled()}/>:<DemoDashboard/>}</>}
