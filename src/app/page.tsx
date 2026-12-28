import Home from '@/components/Home';
import type { Metadata } from 'next';
export const metadata: Metadata = { alternates: { canonical: '/' } };
import {demoPlaces} from '@/lib/server/demo-store';
import {productionCatalogFallback} from '@/lib/server/public-catalog-mode';
import {ownerPublicationEnabled,ownerPublicPlaces,reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
import {productionCatalogEnabled,readProductionCatalog,readProductionCounts} from '@/lib/server/production-catalog';
export const dynamic='force-dynamic';
export default async function Page(){
 if(productionCatalogFallback()){
  if(!productionCatalogEnabled())return <Home items={[]} realMode catalogUnavailable productionDirectory/>;
  try{return <Home items={[]} realMode productionDirectory ownerEnabled ownerPlaces={(await readProductionCatalog('','',0,null)).slice(0,20)} counts={await readProductionCounts().catch(()=>undefined)}/>}
  catch{console.error('Production home catalog unavailable');return <Home items={[]} realMode catalogUnavailable productionDirectory/>}
 }
 const ownerEnabled=ownerPublicationEnabled(),realMode=reviewedCatalogPreviewEnabled();
 return <Home items={realMode?[]:await demoPlaces()} realMode={realMode} catalogUnavailable={realMode&&!ownerEnabled} ownerEnabled={ownerEnabled} ownerPlaces={ownerEnabled?await ownerPublicPlaces():[]}/>;
}
