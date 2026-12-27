import {notFound} from 'next/navigation';
import PlaceDetail from '@/components/PlaceDetail';
import {reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
import {demoPlaces} from '@/lib/server/demo-store';
import {productionCatalogFallback} from '@/lib/server/public-catalog-mode';
import type {Metadata} from 'next';
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{const{id}=await params;return{title:'تفاصيل مكان | يلا نخرج',description:'تفاصيل مكان الخروجة في شبين الكوم: العنوان والمواعيد والصور على يلا نخرج.',robots:{index:false,follow:false},alternates:{canonical:`/place/${id}`},openGraph:{type:'website',locale:'ar_EG',url:`/place/${id}`,siteName:'يلا نخرج',title:'تفاصيل مكان | يلا نخرج',description:'تفاصيل مكان الخروجة في شبين الكوم على يلا نخرج.'}};}
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){if(productionCatalogFallback()||reviewedCatalogPreviewEnabled())notFound();const {id}=await params;const place=(await demoPlaces()).find(p=>String(p.id)===id);if(!place)notFound();return <PlaceDetail place={place}/>}
