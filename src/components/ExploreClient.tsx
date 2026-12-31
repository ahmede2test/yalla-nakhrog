'use client';
import Link from 'next/link';
import {useEffect,useMemo,useRef,useState,type ChangeEvent} from 'react';
import {Armchair,Bike,Car,Clock,Clock3,Coffee,CreditCard,Gamepad2,Laptop,MapPin,Navigation,Phone,Search,SlidersHorizontal,Sparkles,Star,Sun,Tv,Users,UtensilsCrossed,Wifi,type LucideIcon} from 'lucide-react';
import {fallbackBackground,resolveAmenities} from '@/lib/amenities';
import {typeLabel} from '@/lib/seo';
import {computeOpenStatus,type OpeningHours} from '@/lib/opening-hours';
import {haversineKm} from '@/lib/geo';
import CatalogMap, {type MapBounds} from './CatalogMap';
import {FavoriteButton} from './CatalogFavorites';

export type ExplorePlace={id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string;description:string;phone?:string|null;hours?:string|null;latitude?:number|null;longitude?:number|null;imageCount?:number;openingHours?:OpeningHours|null;amenities?:string[]|null;categories?:('restaurant'|'cafe'|'entertainment')[]|null;rating?:number|null;reviewCount?:number};

const categories=['الكل','مطاعم وكافيهات','مطاعم','كافيهات','ترفيه','عروض']; const COUNT_KEYS:Record<string,string>={'الكل':'all','مطاعم وكافيهات':'food','مطاعم':'restaurant','كافيهات':'cafe','ترفيه':'entertainment','عروض':'offers'};
const labels:Record<ExplorePlace['category'],string>={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};
const AMENITY_ICONS:Record<string,LucideIcon>={wifi:Wifi,outdoor:Sun,indoor:Armchair,work:Laptop,delivery:Bike,cards:CreditCard,open24:Clock3,family:Users,screens:Tv,parking:Car,specialty:Coffee};
function CategoryGlyph({category}:{category:ExplorePlace['category']}){
 const Icon=category==='restaurant'?UtensilsCrossed:category==='cafe'?Coffee:Gamepad2;
 return <Icon size={68} strokeWidth={1.1}/>;
}

export default function ExploreClient({places,query,category,page,hasNext,unavailable=false,detailBase,counts}:{places:ExplorePlace[];query:string;category:string;page:number;hasNext:boolean;unavailable?:boolean;detailBase:"/owner-place"|"/catalog";counts?:Partial<Record<string,number>>}){
 const [highlightedId,setHighlightedId]=useState<string|null>(null);
 const [badges,setBadges]=useState<Record<string,{verified?:boolean;plan?:string;hidden?:boolean}>>({});
 useEffect(()=>{
  const ids=(places??[]).map((p)=>p.id).filter(Boolean).slice(0,40);
  if(!ids.length)return;
  let alive=true;
  fetch(`/api/place-badges?ids=${ids.join(',')}`).then(r=>r.ok?r.json():null).then(d=>{if(alive&&d)setBadges(d)}).catch(()=>{});
  return()=>{alive=false};
 },[places?.length]);
 const [searchAsYouMove,setSearchAsYouMove]=useState(false);
 const [viewport,setViewport]=useState<MapBounds|null>(null);
 const [openNow,setOpenNow]=useState(false);
 const [sortMode,setSortMode]=useState<'default'|'nearest'>('default');
 const [userLoc,setUserLoc]=useState<{lat:number;lng:number}|null>(null);
 const [locNote,setLocNote]=useState('');
 const [q,setQ]=useState(query);
 const visiblePlaces=useMemo(()=>{
  let list=places;const needle=q.trim().toLowerCase();if(needle)list=list.filter(p=>p.name.toLowerCase().includes(needle)||(p.address||'').toLowerCase().includes(needle)||(p.description||'').toLowerCase().includes(needle)||labels[p.category].includes(needle));
  if(openNow)list=list.filter(p=>{if(!p.openingHours)return false;const st=computeOpenStatus(p.openingHours).state;return st==='open'||st==='always';});
  if(sortMode==='nearest'&&userLoc){
   const dist=(p:ExplorePlace)=>typeof p.latitude==='number'&&typeof p.longitude==='number'?haversineKm(userLoc.lat,userLoc.lng,p.latitude,p.longitude):Number.POSITIVE_INFINITY;
   list=[...list].sort((x,y)=>dist(x)-dist(y));
  }
  return list;
 },[places,openNow,sortMode,userLoc,q]);
 function chooseNearest(e:ChangeEvent<HTMLSelectElement>){
  const v=e.target.value as 'default'|'nearest';
  if(v==='default'){setSortMode('default');return}
  if(userLoc){setSortMode('nearest');return}
  if(!('geolocation' in navigator)){setLocNote('المتصفح مش بيدعم تحديد الموقع هنا — الترتيب الافتراضي شغال.');return}
  setLocNote('بنحدد موقعك…');
  navigator.geolocation.getCurrentPosition(
   pos=>{setUserLoc({lat:pos.coords.latitude,lng:pos.coords.longitude});setSortMode('nearest');setLocNote('')},
   ()=>{setLocNote('ما قدرناش نحدد موقعك — فعّل الموقع في المتصفح أو سيب الترتيب الافتراضي.');setSortMode('default')},
   {timeout:8000});
 }
 const cardRefs=useRef(new Map<string,HTMLElement|null>());
 const mapPlaces=useMemo(()=>{
  if(!searchAsYouMove||!viewport)return visiblePlaces;
  return visiblePlaces.filter(p=>typeof p.latitude==='number'&&typeof p.longitude==='number'&&p.latitude<=viewport.north&&p.latitude>=viewport.south&&p.longitude<=viewport.east&&p.longitude>=viewport.west);
 },[visiblePlaces,searchAsYouMove,viewport]);
 function link(n:number){const p=new URLSearchParams();if(query)p.set('q',query);if(category!=='الكل')p.set('category',category);if(n>1)p.set('page',String(n));return `/explore${p.size?'?'+p.toString():''}`}
 function scrollToPlace(id:string){cardRefs.current.get(id)?.scrollIntoView({behavior:'smooth',block:'center'})}
 return <div className="explore-modern">
  <aside className="results-panel explore-filters" aria-label="فلترة النتائج">
   <h2 className="explore-filter-title"><SlidersHorizontal size={18}/> فلترة</h2>
   <form action="/explore">
    <label className="reviewed-search">بتدور على إيه؟ <input name="q" aria-label="ابحث عن مكان" value={q} onChange={e=>setQ(e.target.value)} maxLength={120} placeholder="اسم المكان أو عنوانه"/></label>
    <div className="explore-tabs" role="group" aria-label="الأقسام">{categories.map(c=><button key={c} type="submit" name="category" value={c} aria-pressed={category===c} className={category===c?'active':''}>{c}{counts&&<span className="pill-count">{counts[COUNT_KEYS[c]]??0}</span>}</button>)}</div>
    <button type="submit" className="filter-done reviewed-submit">بحث</button>
    {(query||q.trim()||category!=='الكل')&&<Link className="explore-filter-reset" href="/explore">إعادة الفلترة</Link>}
   </form>
   <label className="map-move-toggle"><input type="checkbox" checked={openNow} onChange={e=>setOpenNow(e.target.checked)}/> مفتوح الآن فقط</label>
   <label className="explore-sort">ترتيب النتائج <select value={sortMode} onChange={chooseNearest}><option value="default">الافتراضي</option><option value="nearest">الأقرب إليّ</option></select></label>
   {locNote&&<p className="explore-filter-note" role="status">{locNote}</p>}
   <p className="explore-filter-note">الأماكن بتظهر هنا بعد ما أصحابها يبعتوها وتتوافق عليها المراجعة.</p>
  </aside>
  <section className="results-panel explore-results">
   <div className="results-heading"><div><h2>الأماكن المنشورة</h2><p>صفحة {page} · عرض {visiblePlaces.length} مكان</p></div></div>
   <div className="results-list">{[...visiblePlaces].sort((a,b)=>((badges[b.id]?.plan==='partner'?2:badges[b.id]?.plan==='featured'?1:0)-(badges[a.id]?.plan==='partner'?2:badges[a.id]?.plan==='featured'?1:0))).map(place=><article className={`explore-card reviewed-card${highlightedId===place.id?' is-highlighted':''}`} key={place.id} ref={el=>{cardRefs.current.set(place.id,el)}} onMouseEnter={()=>setHighlightedId(place.id)} onMouseLeave={()=>setHighlightedId(null)} onFocus={()=>setHighlightedId(place.id)} onBlur={()=>setHighlightedId(null)}>
    <div className="reviewed-media">{(place.imageCount??0)>0?<img src={`/api/places/${place.id}/image?n=0&v=2&w=720`} alt={`صورة ${place.name}`} loading="lazy" width={800} height={450}/>:<div className={`reviewed-placeholder reviewed-placeholder-${place.category} explore-cover-fallback`} style={{background:fallbackBackground(place.category,place.id)}} role="img" aria-label="صورة توضيحية للمكان"><CategoryGlyph category={place.category}/><span className="explore-cover-mark" aria-hidden="true"><CategoryGlyph category={place.category}/></span><span className="explore-cover-word" aria-hidden="true">{typeLabel(place.category,place.categories)}</span></div>}<span className="explore-card-chip">{typeLabel(place.category,place.categories)}</span>{place.openingHours?(()=>{const s=computeOpenStatus(place.openingHours);return s.state==='unknown'?null:<span className={`explore-open-chip${s.state==='closed'?' is-closed':''}`}>{s.label}</span>})():null}<span className="explore-card-fav"><FavoriteButton id={place.id}/></span></div>
    <div className="explore-card-body"><h3><Link href={`${detailBase}/${place.id}`}>{place.name}</Link>{badges[place.id]?.verified?<span className="pd-verified" title="مكان موثّق" style={{marginInlineStart:6}}><svg viewBox="0 0 22 22" width="16" height="16" aria-hidden="true"><path d="M11.0 0.0 L13.3 2.4 L16.5 1.5 L17.3 4.7 L20.5 5.5 L19.6 8.7 L22.0 11.0 L19.6 13.3 L20.5 16.5 L17.3 17.3 L16.5 20.5 L13.3 19.6 L11.0 22.0 L8.7 19.6 L5.5 20.5 L4.7 17.3 L1.5 16.5 L2.4 13.3 L0.0 11.0 L2.4 8.7 L1.5 5.5 L4.7 4.7 L5.5 1.5 L8.7 2.4 Z" fill="#1877F2"/><path d="M6.6 11.3l3 3 5.8-6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>:null}{badges[place.id]?.plan==='featured'?<span className="card-plan">مميّز</span>:badges[place.id]?.plan==='partner'?<span className="card-plan is-partner">شريك</span>:null}</h3>{(place.reviewCount??0)>0&&place.rating!=null&&<div className="explore-rating" aria-label={`تقييم ${place.rating} من 5 من ${place.reviewCount} تقييم`}><Star size={13} fill="currentColor"/><b>{place.rating.toFixed(1)}</b><span>· {place.reviewCount===1?'تقييم واحد':place.reviewCount===2?'تقييمين':`${place.reviewCount} تقييمات`}</span></div>}{place.description&&<p>{place.description}</p>}{resolveAmenities(place.amenities,place.description).length>0&&<div className="explore-amenities">{resolveAmenities(place.amenities,place.description).slice(0,3).map(a=>{const Icon=AMENITY_ICONS[a.id]??Sparkles;return <span key={a.id} className="explore-amenity-chip"><Icon size={13}/>{a.label}</span>})}</div>}{place.address&&<div className="card-location"><MapPin size={15}/>{place.address}</div>}{userLoc&&typeof place.latitude==='number'&&typeof place.longitude==='number'&&<div className="card-meta-line"><MapPin size={15}/> يبعد {haversineKm(userLoc.lat,userLoc.lng,place.latitude,place.longitude)<1?'أقل من كم':'حوالي '+haversineKm(userLoc.lat,userLoc.lng,place.latitude,place.longitude).toFixed(1)+' كم'}</div>}{place.hours&&<div className="card-meta-line"><Clock size={15}/>{place.hours}</div>}{place.phone&&<div className="card-meta-line"><Phone size={15}/><span dir="ltr">{place.phone}</span></div>}<div className="explore-card-actions"><Link className="explore-quick" href={`${detailBase}/${place.id}`}>تفاصيل المكان</Link>{place.phone&&<a className="explore-call-btn" href={`tel:${place.phone.replace(/[^\d+]/g,'')}`} aria-label={`اتصال بـ ${place.name}`}><Phone size={17}/></a>}{((typeof place.latitude==='number'&&typeof place.longitude==='number')||place.address)?<a className="explore-dir-btn" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(typeof place.latitude==='number'&&typeof place.longitude==='number'?`${place.latitude},${place.longitude}`:(place.address||''))}`} target="_blank" rel="noreferrer" aria-label={`الاتجاهات إلى ${place.name}`}><Navigation size={17}/></a>:null}</div></div>
   </article>)}</div>
   {visiblePlaces.length===0&&<div className="explore-empty"><Search size={30}/><h3>{unavailable?'الدليل تحت التجهيز':openNow&&places.length>0?'مفيش أماكن مفتوحة دلوقتي من النتايج دي':(query||q.trim()||category!=='الكل')?'مفيش أماكن مطابقة':'لا توجد أماكن منشورة في الصفحة دي'}</h3><p>{unavailable?'الأماكن تظهر هنا بعد تجهيز الخدمة ومراجعتها.':openNow&&places.length>0?'جرّب تلغي فلتر «مفتوح الآن» أو شوف صفحة تانية.':(query||q.trim()||category!=='الكل')?'جرّب كلمة أو قسم تاني.':'الأماكن بتظهر بعد مراجعتها والموافقة على نشرها.'}</p></div>}
   {(page>1||hasNext)&&<nav className="catalog-pagination" aria-label="صفحات الأماكن">{page>1&&<Link href={link(page-1)}>الصفحة السابقة</Link>}{hasNext&&<Link href={link(page+1)}>الصفحة التالية</Link>}</nav>}
  </section>
  {!unavailable&&<section className="results-panel explore-mapcol" aria-label="خريطة الأماكن">
   <div className="results-heading"><div><h2>الخريطة</h2><p>أماكن شبين الكوم المنشورة على الخريطة</p></div></div>
   <label className="map-move-toggle"><input type="checkbox" checked={searchAsYouMove} onChange={e=>setSearchAsYouMove(e.target.checked)}/> البحث أثناء تحريك الخريطة</label>
   <CatalogMap places={mapPlaces} highlightedId={highlightedId} onBoundsChange={setViewport} onSelectPlace={scrollToPlace}/>
  </section>}
 </div>;
}
