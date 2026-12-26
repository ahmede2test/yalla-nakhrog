'use client';
import Link from 'next/link';
import {useMemo,useRef,useState} from 'react';
import {Clock,MapPin,Phone,Search} from 'lucide-react';
import CatalogMap, {type MapBounds} from './CatalogMap';
import {FavoriteButton} from './CatalogFavorites';

export type ExplorePlace={id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string;description:string;phone?:string|null;hours?:string|null;latitude?:number|null;longitude?:number|null;imageCount?:number};

const categories=['الكل','مطاعم وكافيهات','مطاعم','كافيهات','ترفيه'];
const labels:Record<ExplorePlace['category'],string>={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};

export default function ExploreClient({places,query,category,page,hasNext,unavailable=false,detailBase}:{places:ExplorePlace[];query:string;category:string;page:number;hasNext:boolean;unavailable?:boolean;detailBase:"/owner-place"|"/catalog"}){
 const [highlightedId,setHighlightedId]=useState<string|null>(null);
 const [searchAsYouMove,setSearchAsYouMove]=useState(false);
 const [viewport,setViewport]=useState<MapBounds|null>(null);
 const cardRefs=useRef(new Map<string,HTMLElement|null>());
 const mapPlaces=useMemo(()=>{
  if(!searchAsYouMove||!viewport)return places;
  return places.filter(p=>typeof p.latitude==='number'&&typeof p.longitude==='number'&&p.latitude<=viewport.north&&p.latitude>=viewport.south&&p.longitude<=viewport.east&&p.longitude>=viewport.west);
 },[places,searchAsYouMove,viewport]);
 function link(n:number){const p=new URLSearchParams();if(query)p.set('q',query);if(category!=='الكل')p.set('category',category);if(n>1)p.set('page',String(n));return `/explore${p.size?'?'+p.toString():''}`}
 function scrollToPlace(id:string){cardRefs.current.get(id)?.scrollIntoView({behavior:'smooth',block:'center'})}
 return <div className="explore-modern">
  <aside className="results-panel explore-filters" aria-label="فلترة النتائج">
   <h2>فلترة</h2>
   <form action="/explore">
    <label className="reviewed-search">بتدور على إيه؟ <input name="q" aria-label="ابحث عن مكان" defaultValue={query} maxLength={120} placeholder="اسم المكان أو عنوانه"/></label>
    <div className="explore-tabs" role="group" aria-label="الأقسام">{categories.map(c=><button key={c} type="submit" name="category" value={c} aria-pressed={category===c} className={category===c?'active':''}>{c}</button>)}</div>
    <button type="submit" className="filter-done reviewed-submit">بحث</button>
    {(query||category!=='الكل')&&<Link className="explore-filter-reset" href="/explore">إعادة الفلترة</Link>}
   </form>
   <p className="explore-filter-note">الأماكن بتظهر هنا بعد ما أصحابها يبعتوها وتتوافق عليها المراجعة.</p>
  </aside>
  <section className="results-panel explore-results">
   <div className="results-heading"><div><h2>الأماكن المنشورة</h2><p>صفحة {page} · عرض {places.length} مكان</p></div></div>
   <div className="results-list">{places.map(place=><article className={`explore-card reviewed-card${highlightedId===place.id?' is-highlighted':''}`} key={place.id} ref={el=>{cardRefs.current.set(place.id,el)}} onMouseEnter={()=>setHighlightedId(place.id)} onMouseLeave={()=>setHighlightedId(null)} onFocus={()=>setHighlightedId(place.id)} onBlur={()=>setHighlightedId(null)}>
    <div className="reviewed-media">{(place.imageCount??0)>0?<img src={`/api/places/${place.id}/image?n=0`} alt={`صورة ${place.name}`} loading="lazy" width={800} height={450}/>:<img className="reviewed-placeholder" src="/images/place-placeholder.svg" alt="صورة توضيحية للمكان" width={800} height={450}/>}<span className="explore-card-chip">{labels[place.category]}</span><span className="explore-card-fav"><FavoriteButton id={place.id}/></span></div>
    <div className="explore-card-body"><h3><Link href={`${detailBase}/${place.id}`}>{place.name}</Link></h3>{place.description&&<p>{place.description}</p>}{place.address&&<div className="card-location"><MapPin size={15}/>{place.address}</div>}{place.hours&&<div className="card-meta-line"><Clock size={15}/>{place.hours}</div>}{place.phone&&<div className="card-meta-line"><Phone size={15}/><span dir="ltr">{place.phone}</span></div>}<Link className="explore-quick" href={`${detailBase}/${place.id}`}>تفاصيل المكان ←</Link></div>
   </article>)}</div>
   {places.length===0&&<div className="explore-empty"><Search size={30}/><h3>{unavailable?'الدليل تحت التجهيز':query||category!=='الكل'?'مفيش أماكن مطابقة':'لا توجد أماكن منشورة في الصفحة دي'}</h3><p>{unavailable?'الأماكن تظهر هنا بعد تجهيز الخدمة ومراجعتها.':query||category!=='الكل'?'جرّب كلمة أو قسم تاني.':'الأماكن بتظهر بعد مراجعتها والموافقة على نشرها.'}</p></div>}
   {(page>1||hasNext)&&<nav className="catalog-pagination" aria-label="صفحات الأماكن">{page>1&&<Link href={link(page-1)}>الصفحة السابقة</Link>}{hasNext&&<Link href={link(page+1)}>الصفحة التالية</Link>}</nav>}
  </section>
  {!unavailable&&<section className="results-panel explore-mapcol" aria-label="خريطة الأماكن">
   <div className="results-heading"><div><h2>الخريطة</h2><p>أماكن شبين الكوم المنشورة على الخريطة</p></div></div>
   <label className="map-move-toggle"><input type="checkbox" checked={searchAsYouMove} onChange={e=>setSearchAsYouMove(e.target.checked)}/> البحث أثناء تحريك الخريطة</label>
   <CatalogMap places={mapPlaces} highlightedId={highlightedId} onBoundsChange={setViewport} onSelectPlace={scrollToPlace}/>
  </section>}
 </div>;
}
