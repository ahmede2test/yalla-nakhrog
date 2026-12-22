import Home from '@/components/Home';
import {demoPlaces} from '@/lib/server/demo-store';
export const dynamic='force-dynamic';
export default async function Page(){return <Home items={await demoPlaces()}/>}
