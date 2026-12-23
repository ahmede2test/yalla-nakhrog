import {notFound} from 'next/navigation';
import Link from 'next/link';
import {z} from 'zod';
import SiteHeader from '@/components/SiteHeader';
import {ReviewedFavoriteButton} from '@/components/ReviewedFavorites';
import {ownerPublicationEnabled,ownerPublicDetail,reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
export const dynamic='force-dynamic';
const categories={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};
export default async function Page({params}:{params:Promise<{id:string}>}){
 if(!ownerPublicationEnabled())notFound();
 const id=z.string().uuid().safeParse((await params).id);if(!id.success)notFound();
 const place=await ownerPublicDetail(id.data);if(!place)notFound();
 return <><SiteHeader realCatalog={reviewedCatalogPreviewEnabled()}/><main className="catalog-page"><div className="catalog-wrap"><Link className="catalog-back" href="/explore">العودة للاستكشاف</Link><article className="catalog-detail"><img className="reviewed-placeholder reviewed-detail-placeholder" src="/images/place-placeholder.svg" alt="صورة افتراضية للمكان" width="800" height="360"/><div className="catalog-detail-head"><span className="catalog-kicker">مكان منشور بعد المراجعة</span><p className="catalog-detail-category">{categories[place.category]}</p><h1>{place.name}</h1>{reviewedCatalogPreviewEnabled()&&<ReviewedFavoriteButton id={place.id}/>}</div><section className="catalog-detail-about"><h2>العنوان</h2><p>{place.address||'العنوان غير متاح حاليًا.'}</p></section><section className="catalog-detail-about"><h2>مواعيد العمل</h2><p style={{whiteSpace:'pre-wrap'}}>{place.hours||'المواعيد غير متاحة حاليًا.'}</p></section><section className="catalog-detail-about"><h2>عن المكان</h2><p style={{whiteSpace:'pre-wrap'}}>{place.description||'الوصف غير متاح حاليًا.'}</p></section></article></div></main></>;
}
