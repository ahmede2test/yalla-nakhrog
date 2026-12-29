import Home from '@/components/Home';
import type { Metadata } from 'next';
export const metadata: Metadata = { alternates: { canonical: '/' } };
import {demoPlaces} from '@/lib/server/demo-store';
import {productionCatalogFallback} from '@/lib/server/public-catalog-mode';
import {ownerPublicationEnabled,ownerPublicPlaces,reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
import {productionCatalogEnabled,readProductionCatalog,readProductionCounts} from '@/lib/server/production-catalog';
// Public directory page: cached at the edge for a minute instead of being
// rebuilt on every visit (PageSpeed: 1.2s document latency). A newly
// published place shows up within 60 seconds.
export const revalidate=60;
export default async function Page(){
 if(productionCatalogFallback()){
  if(!productionCatalogEnabled())return <Home items={[]} realMode catalogUnavailable productionDirectory/>;
  try{const [places,counts]=await Promise.all([readProductionCatalog('','',0,null),readProductionCounts().catch(()=>undefined)]);return <Home items={[]} realMode productionDirectory ownerEnabled ownerPlaces={places.slice(0,20)} counts={counts}/>}
  catch{console.error('Production home catalog unavailable');return <Home items={[]} realMode catalogUnavailable productionDirectory/>}
 }
 const ownerEnabled=ownerPublicationEnabled(),realMode=reviewedCatalogPreviewEnabled();
 return <Home items={realMode?[]:await demoPlaces()} realMode={realMode} catalogUnavailable={realMode&&!ownerEnabled} ownerEnabled={ownerEnabled} ownerPlaces={ownerEnabled?await ownerPublicPlaces():[]}/>;
}
