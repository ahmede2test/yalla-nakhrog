import SiteHeader from './SiteHeader';
import ExploreClient, {type ExplorePlace} from './ExploreClient';
import {itemListLd, ldJson} from '@/lib/seo';

export type {ExplorePlace};

export default function ReviewedExplore({places,query,category,page,hasNext,unavailable=false,detailBase="/owner-place",counts}:{places:ExplorePlace[];query:string;category:string;page:number;hasNext:boolean;unavailable?:boolean;detailBase?:"/owner-place"|"/catalog";counts?:Partial<Record<string,number>>}){
 return <main className="explore-page" dir="rtl"><SiteHeader realCatalog/><div className="explore-content">
  <div className="explore-intro"><div><div className="kicker"><span/> خروجات على مزاجك</div><h1>اكتشف <em>شبين الكوم</em></h1><p>{unavailable?'الدليل لسه تحت التجهيز.':'أماكن أُرسلت للمراجعة وتمت الموافقة على نشرها.'}</p></div></div>
  <ExploreClient counts={counts} places={places} query={query} category={category} page={page} hasNext={hasNext} unavailable={unavailable} detailBase={detailBase}/>
  {places.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{__html: ldJson(itemListLd('أماكن الخروج في شبين الكوم', '/explore', places.map((place) => ({name: place.name, path: `${detailBase}/${place.id}`}))))}}/>}
 </div></main>;
}
