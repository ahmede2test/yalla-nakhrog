import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import {SavedPlaces} from '@/components/CatalogFavorites';
export const metadata:Metadata={title:'المحفوظات | يلا نخرج',robots:{index:false,follow:false}};
export default function FavoritesPage(){return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-title"><div><span>خروجاتك على مزاجك</span><h1>أماكنك المحفوظة</h1></div></div><SavedPlaces/></div></main></>}
