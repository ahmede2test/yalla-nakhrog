import SiteHeader from '@/components/SiteHeader';import DemoFavorites from '@/components/DemoFavorites';
import {ReviewedSavedPlaces} from '@/components/ReviewedFavorites';
import {reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
import {demoPlaces} from '@/lib/server/demo-store';
export const dynamic='force-dynamic';
export default async function Page(){if(reviewedCatalogPreviewEnabled())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><h1>الأماكن المحفوظة</h1><ReviewedSavedPlaces/></div></main></>;return <><SiteHeader/><DemoFavorites places={await demoPlaces()}/></>}
