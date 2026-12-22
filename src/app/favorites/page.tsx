import SiteHeader from '@/components/SiteHeader';import DemoFavorites from '@/components/DemoFavorites';
import {demoPlaces} from '@/lib/server/demo-store';
export const dynamic='force-dynamic';
export default async function Page(){return <><SiteHeader/><DemoFavorites places={await demoPlaces()}/></>}
