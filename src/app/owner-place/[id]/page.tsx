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
 return <><SiteHeader realCatalog={reviewedCatalogPreviewEnabled()}/><main className="catalog-page"><div className="catalog-wrap"><article className="owner-workspace-card"><p>{categories[place.category]}</p><h1>{place.name}</h1>{place.address&&<p>{place.address}</p>}{place.description&&<p>{place.description}</p>}{reviewedCatalogPreviewEnabled()&&<ReviewedFavoriteButton id={place.id}/>}<Link href="/explore">العودة للاستكشاف</Link></article></div></main></>;
}
