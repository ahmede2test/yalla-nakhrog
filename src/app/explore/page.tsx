import type { Metadata } from 'next';
import Explore from '@/components/Explore';
import ReviewedExplore from '@/components/ReviewedExplore';
import {ownerPublicationEnabled,ownerPublicPlaces,searchOwnerPublicPlaces,reviewedCatalogPreviewEnabled} from '@/lib/server/owner-publication';
import {demoPlaces} from '@/lib/server/demo-store';
import {productionCatalogFallback} from '@/lib/server/public-catalog-mode';
import {productionCatalogEnabled,readProductionCatalog,readProductionCounts} from '@/lib/server/production-catalog';
export const dynamic='force-dynamic';
export const metadata: Metadata = { title: 'مطاعم وكافيهات شبين الكوم — أماكن الخروج | يلا نخرج', description: 'تصفّح مطاعم وكافيهات وأماكن الخروج المنشورة بعد المراجعة في شبين الكوم والمنوفية — بالصور الحقيقية والمواعيد والخريطة. ابحث وفلتر حسب النوع والمكان واكتشف خروجاتك الجاية.', alternates: { canonical: '/explore' } };
export default async function Page({searchParams}:{searchParams:Promise<{q?:string|string[];category?:string|string[];page?:string|string[]}>}){
 if(productionCatalogFallback()){
  if(!productionCatalogEnabled())return <ReviewedExplore places={[]} query="" category="الكل" page={1} hasNext={false} unavailable/>;
  const params=await searchParams;
  const q=typeof params.q==='string'?params.q.trim().slice(0,120):'';
  const types:Record<string,string>={'مطاعم':'restaurant','كافيهات':'cafe','ترفيه':'entertainment','مطاعم وكافيهات':'food','عروض':'offers'};
  const valid=typeof params.category==='string'&&Object.hasOwn(types,params.category)?params.category:'الكل';
  const page=typeof params.page==='string'&&/^\d{1,3}$/.test(params.page)?Math.max(1,Math.min(Number(params.page),500)):1;
  try{const places=await readProductionCatalog(q,types[valid]||'',(page-1)*20,null);const counts=await readProductionCounts().catch(()=>undefined);return <ReviewedExplore counts={counts} places={places.slice(0,20)} query={q} category={valid} page={page} hasNext={places.length>20&&page<500} detailBase="/catalog"/>}
  catch{console.error('Production explore catalog unavailable');return <ReviewedExplore places={[]} query={q} category={valid} page={page} hasNext={false} unavailable detailBase="/catalog"/>}
 }
 if(reviewedCatalogPreviewEnabled()){
  const params=await searchParams;const q=typeof params.q==='string'?params.q.trim().slice(0,120):'';
  const category=typeof params.category==='string'?params.category:'';const types:Record<string,string>={'مطاعم':'restaurant','كافيهات':'cafe','ترفيه':'entertainment','مطاعم وكافيهات':'food','عروض':'offers'};
  const valid=Object.hasOwn(types,category)?category:'الكل';const page=typeof params.page==='string'&&/^\d{1,3}$/.test(params.page)?Math.max(1,Math.min(Number(params.page),501)):1;
  const places=await searchOwnerPublicPlaces(q,types[valid]||'',(page-1)*20);
  return <ReviewedExplore places={places.slice(0,20)} query={q} category={valid} page={page} hasNext={places.length>20&&page<501}/>;
 }
 return <Explore places={await demoPlaces()} ownerPlaces={ownerPublicationEnabled()?await ownerPublicPlaces():[]}/>;
}
