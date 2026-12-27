import SiteHeader from '@/components/SiteHeader';import DemoFavorites from '@/components/DemoFavorites';
import {ReviewedSavedPlaces} from '@/components/ReviewedFavorites';
import {SavedPlaces} from '@/components/CatalogFavorites';
import {reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
import {demoPlaces} from '@/lib/server/demo-store';
import {productionCatalogFallback} from '@/lib/server/public-catalog-mode';
export const dynamic='force-dynamic';
<<<<<<< HEAD
export default async function Page(){if(productionCatalogFallback())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="favorites-head"><h1>الأماكن المحفوظة</h1><p>كل الأماكن اللي حفظتها هنا على هذا المتصفح فقط — من غير حساب، وممكن تختفي لو مسحت بيانات المتصفح أو غيّرت الجهاز</p></div><SavedPlaces/></div></main></>;if(reviewedCatalogPreviewEnabled())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="favorites-head"><h1>الأماكن المحفوظة</h1><p>كل الأماكن اللي حفظتها هنا على هذا المتصفح فقط — من غير حساب، وممكن تختفي لو مسحت بيانات المتصفح أو غيّرت الجهاز</p></div><ReviewedSavedPlaces/></div></main></>;return <><SiteHeader/><DemoFavorites places={await demoPlaces()}/></>}
=======
export default async function Page(){if(productionCatalogFallback())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="favorites-head"><h1>الأماكن المحفوظة</h1><p>كل الأماكن اللي حفظتها على هذا المتصفح، في مكان واحد</p></div><SavedPlaces/></div></main></>;if(reviewedCatalogPreviewEnabled())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="favorites-head"><h1>الأماكن المحفوظة</h1><p>كل الأماكن اللي حفظتها على هذا المتصفح، في مكان واحد</p></div><ReviewedSavedPlaces/></div></main></>;return <><SiteHeader/><DemoFavorites places={await demoPlaces()}/></>}
>>>>>>> origin/main
