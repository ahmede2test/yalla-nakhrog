import Home from '@/components/Home';
import {demoPlaces} from '@/lib/server/demo-store';
import {ownerPublicationEnabled,ownerPublicPlaces} from '@/lib/server/owner-publication';
export const dynamic='force-dynamic';
export default async function Page(){const ownerEnabled=ownerPublicationEnabled();return <Home items={await demoPlaces()} ownerEnabled={ownerEnabled} ownerPlaces={ownerEnabled?await ownerPublicPlaces():[]}/>}
