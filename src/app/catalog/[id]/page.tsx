import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {ArrowRight, MapPin, ShieldCheck} from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import {FavoriteButton} from '@/components/CatalogFavorites';
import {catalogDetail,catalogEnabled} from '@/lib/server/catalog';
import {z} from 'zod';

export const dynamic='force-dynamic';
export const runtime='nodejs';
// Keep unpublished material and the prelaunch directory out of search engines.
export const metadata:Metadata={title:'تفاصيل المكان | يلا نخرج',robots:{index:false,follow:false}};
type Place={id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string;description:string;phone?:string;hours?:string;latitude?:number|null;longitude?:number|null;image_count?:number};
const categories={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};
export default async function CatalogDetail({params}:{params:Promise<{id:string}>}){
 const id=z.string().uuid().safeParse((await params).id);
 if(!id.success)notFound();
 if(!catalogEnabled())return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-empty"><h1>الدليل الحقيقي لسه تحت التجهيز</h1><p>الأماكن المراجَعة هتظهر بعد تجهيز الدليل وتفعيله.</p><Link href="/catalog">الرجوع للدليل <ArrowRight size={17}/></Link></div></div></main></>;
 let place:Place|null;
 try{place=await catalogDetail(id.data) as Place|null}catch{console.error('Catalog detail unavailable');return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-empty"><h1>التفاصيل غير متاحة حاليًا</h1><p>جرّب تاني في وقت لاحق.</p><Link href="/catalog">الرجوع للدليل <ArrowRight size={17}/></Link></div></div></main></>}
 if(!place)notFound();
 return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><Link className="catalog-back" href="/catalog"><ArrowRight size={17}/> كل الأماكن</Link><article className="catalog-detail"><div className="catalog-detail-head"><span className="catalog-kicker"><ShieldCheck size={17}/> مكان تمت مراجعته</span><p className="catalog-detail-category">{categories[place.category]}</p><h1>{place.name}</h1><p className="catalog-detail-address"><MapPin size={18}/>{place.address||'العنوان غير متاح حاليًا'}</p><FavoriteButton id={place.id}/></div>{(place.image_count??0)>0&&<div className="catalog-detail-gallery"><img className="catalog-detail-hero-img" src={`/api/places/${place.id}/image?n=0`} alt={`صورة ${place.name}`}/>{place.image_count!>1&&<div className="catalog-detail-thumbs">{Array.from({length:Math.min(4,place.image_count!)},(_,i)=><img key={i} src={`/api/places/${place.id}/image?n=${i}`} alt={`صورة ${place.name} ${i+1}`} loading="lazy"/>)}</div>}</div>}<section className="catalog-detail-about"><h2>عن المكان</h2><p>{place.description||'الوصف غير متاح حاليًا.'}</p>{place.phone&&<p>الهاتف: <span dir="ltr">{place.phone}</span></p>}{place.hours&&<p>المواعيد: {place.hours}</p>}{typeof place.latitude==='number'&&typeof place.longitude==='number'&&<p><a href={`https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=16/${place.latitude}/${place.longitude}`} target="_blank" rel="noreferrer">افتح موقع المكان على الخريطة</a></p>}</section><p className="catalog-detail-note">المعلومات المعروضة هي البيانات التي راجعها الفريق ونشرها في دليل يلا نخرج.</p></article></div></main></>;
}
