import Explore from '@/components/Explore';
import {ownerPublicationEnabled,ownerPublicPlaces} from '@/lib/server/owner-publication';
import {demoPlaces} from '@/lib/server/demo-store';
export const dynamic='force-dynamic';
export default async function Page(){return <Explore places={await demoPlaces()} ownerPlaces={ownerPublicationEnabled()?await ownerPublicPlaces():[]}/>}
