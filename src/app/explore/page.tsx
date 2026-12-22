import Explore from '@/components/Explore';
import ReviewedExplore from '@/components/ReviewedExplore';
import {ownerPublicationEnabled,ownerPublicPlaces,reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
import {demoPlaces} from '@/lib/server/demo-store';
export const dynamic='force-dynamic';
export default async function Page(){if(reviewedCatalogPreviewEnabled())return <ReviewedExplore places={await ownerPublicPlaces()}/>;return <Explore places={await demoPlaces()} ownerPlaces={ownerPublicationEnabled()?await ownerPublicPlaces():[]}/>}
