import Home from '@/components/Home';
import {demoPlaces} from '@/lib/server/demo-store';
import {ownerPublicationEnabled,ownerPublicPlaces,reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
export const dynamic='force-dynamic';
export default async function Page(){const ownerEnabled=ownerPublicationEnabled(),realMode=reviewedCatalogPreviewEnabled();return <Home items={realMode?[]:await demoPlaces()} realMode={realMode} ownerEnabled={ownerEnabled} ownerPlaces={ownerEnabled?await ownerPublicPlaces():[]}/>}
