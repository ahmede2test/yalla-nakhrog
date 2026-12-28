import type { Metadata } from 'next';
import SiteHeader from '@/components/SiteHeader';import DemoFavorites from '@/components/DemoFavorites';
import {ReviewedSavedPlaces} from '@/components/ReviewedFavorites';
import {SavedPlaces} from '@/components/CatalogFavorites';
import {reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
import {demoPlaces} from '@/lib/server/demo-store';
import {productionCatalogFallback} from '@/lib/server/public-catalog-mode';
export const dynamic='force-dynamic';
export const metadata: Metadata = { title: 'الأماكن المحفوظة | يلا نخرج', description: 'الأماكن اللي حفظتها على جهازك في يلا نخرج لخروجاتك الجاية في شبين الكوم.', robots: { index: false, follow: false }, alternates: { canonical: '/favorites' }, openGraph: { type: 'website', locale: 'ar_EG', url: '/favorites', siteName: 'يلا نخرج', title: 'الأماكن المحفوظة | يلا نخرج', description: 'الأماكن اللي حفظتها على جهازك في يلا نخرج.' } };
export default async function Page(){if(productionCatalogFallback())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="favorites-head"><h1>الأماكن المحفوظة</h1><p>كل الأماكن اللي حفظتها. مسجّل دخول؟ محفوظاتك بتتزامن مع حسابك على كل أجهزتك. من غير حساب؟ بتفضل على المتصفح ده لوحده وممكن تختفي لو مسحت بيانات المتصفح</p></div><SavedPlaces/></div></main></>;if(reviewedCatalogPreviewEnabled())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="favorites-head"><h1>الأماكن المحفوظة</h1><p>كل الأماكن اللي حفظتها. مسجّل دخول؟ محفوظاتك بتتزامن مع حسابك على كل أجهزتك. من غير حساب؟ بتفضل على المتصفح ده لوحده وممكن تختفي لو مسحت بيانات المتصفح</p></div><ReviewedSavedPlaces/></div></main></>;return <><SiteHeader/><DemoFavorites places={await demoPlaces()}/></>}
