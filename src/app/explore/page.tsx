import Explore from '@/components/Explore';
import {demoPlaces} from '@/lib/server/demo-store';
export const dynamic='force-dynamic';
export default async function Page(){return <Explore places={await demoPlaces()}/>}
