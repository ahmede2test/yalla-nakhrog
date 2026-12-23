import Home from '@/components/Home';
import {demoPlaces} from '@/lib/server/demo-store';
import {productionCatalogFallback} from '@/lib/server/public-catalog-mode';
import {ownerPublicationEnabled,ownerPublicPlaces,reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
export const dynamic='force-dynamic';
export default async function Page(){const ownerEnabled=ownerPublicationEnabled(),realMode=reviewedCatalogPreviewEnabled()||productionCatalogFallback();return <Home items={realMode?[]:await demoPlaces()} realMode={realMode} catalogUnavailable={realMode&&!ownerEnabled} ownerEnabled={ownerEnabled} ownerPlaces={ownerEnabled?await ownerPublicPlaces():[]}/>}
