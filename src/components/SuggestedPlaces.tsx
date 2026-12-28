'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {ChevronLeft,ChevronRight,Coffee,Gamepad2,Navigation,Phone,Search,Trash2,UtensilsCrossed} from 'lucide-react';
import {FavoriteButton} from './CatalogFavorites';
import {computeOpenStatus, type OpeningHours} from '../lib/opening-hours';

export type SuggestedPlace = {
 id:string; name:string; category:'restaurant'|'cafe'|'entertainment';
 address:string; description:string; phone?:string; imageCount:number; openingHours?:OpeningHours|null; latitude?:number|null; longitude?:number|null;
};

export const CATEGORY_LABELS: Record<SuggestedPlace['category'], string> = {
 restaurant: 'مطعم', cafe: 'كافيه', entertainment: 'ترفيه',
};

function CategoryIcon({category, size = 17}:{category:SuggestedPlace['category']; size?:number}){
 return category === 'restaurant' ? <UtensilsCrossed size={size}/> : category === 'cafe' ? <Coffee size={size}/> : <Gamepad2 size={size}/>;
}

// Photo-less places get a deterministic per-place gradient variant (picked
// from the place id) so a row of fallbacks never reads as one repeated image.
const FALLBACK_VARIANTS: Record<SuggestedPlace['category'], string[]> = {
 restaurant: ['linear-gradient(135deg,#8b3034 0%,#c25e3a 100%)','linear-gradient(135deg,#7a2e22 0%,#b3541e 100%)','linear-gradient(135deg,#93402a 0%,#cf7a3d 100%)'],
 cafe: ['linear-gradient(135deg,#8a5a33 0%,#c08a4e 100%)','linear-gradient(135deg,#6d4c2f 0%,#a87b4f 100%)','linear-gradient(135deg,#96684a 0%,#caa06a 100%)'],
 entertainment: ['linear-gradient(135deg,#385b4d 0%,#5d8a76 100%)','linear-gradient(135deg,#2e4a3f 0%,#4d7a68 100%)','linear-gradient(135deg,#41665a 0%,#6f9682 100%)'],
};

function fallbackBackground(category:SuggestedPlace['category'], id:string){
 let h = 0;
 for(const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
 const variants = FALLBACK_VARIANTS[category];
 return variants[h % variants.length];
}

type Props = {
 places: SuggestedPlace[];
 // 'carousel' (default): horizontal auto-scrolling track. 'grid': static
 // responsive grid (favorites page). onRemove swaps the favorite toggle
 // for a remove button that calls back with the place id.
 layout?: 'carousel'|'grid';
 onRemove?: (id:string)=>void;
};

// Reference-style place card built only from real published data: the place's
// own first photo (or a per-place tinted fallback panel), its category, and
// its phone when the owner provided one. No ratings/open-state are invented.
// Cards sit in a horizontal track that auto-advances on its own when there
// are more cards than fit (pauses on hover/focus, respects reduced motion).
export default function SuggestedPlaces({places, layout = 'carousel', onRemove}: Props){
 const trackRef = useRef<HTMLDivElement|null>(null);
 const [paused, setPaused] = useState(false);
 const pausedRef = useRef(false);
 const resumeTimerRef = useRef<number | undefined>(undefined);
 useEffect(()=>{ pausedRef.current = paused; },[paused]);
 function pokePause(){ setPaused(true); window.clearTimeout(resumeTimerRef.current); resumeTimerRef.current = window.setTimeout(()=>setPaused(false), 3000); }
 const [canScroll, setCanScroll] = useState(false);
 const [page, setPage] = useState(0);
 const [pageCount, setPageCount] = useState(1);

 useEffect(()=>{
  const el = trackRef.current;
  if(!el) return;
  const measure = () => setCanScroll(el.scrollWidth > el.clientWidth + 8);
  measure();
  window.addEventListener('resize', measure);
  return () => window.removeEventListener('resize', measure);
 },[places.length]);

 useEffect(()=>{
  const el = trackRef.current;
  if(!el || layout !== 'carousel') return;
  const update = () => {
   const card = el.querySelector<HTMLElement>('.sug-card');
   const step = (card?.offsetWidth ?? 300) + 20;
   const max = Math.max(0, el.scrollWidth - el.clientWidth);
   const pages = max > 8 ? Math.ceil(max / step) + 1 : 1;
   setPageCount(pages);
   setPage(Math.min(pages - 1, Math.round(Math.abs(el.scrollLeft) / step)));
  };
  update();
  el.addEventListener('scroll', update, {passive:true});
  window.addEventListener('resize', update);
  return () => { el.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
 },[layout, places.length]);

 function goToPage(i:number){
  const el = trackRef.current;
  if(!el) return;
  const card = el.querySelector<HTMLElement>('.sug-card');
  const step = (card?.offsetWidth ?? 300) + 20;
  const max = Math.max(0, el.scrollWidth - el.clientWidth);
  const target = Math.min(max, i * step);
  el.scrollTo({left: document.documentElement.dir === 'rtl' ? -target : target, behavior:'smooth'});
 }

 function stepBy(sign:1|-1){
  const el = trackRef.current;
  if(!el) return;
  const card = el.querySelector<HTMLElement>('.sug-card');
  const step = (card?.offsetWidth ?? 300) + 20;
  const max = Math.max(0, el.scrollWidth - el.clientWidth);
  const cur = Math.abs(el.scrollLeft);
  const next = Math.min(max, Math.max(0, cur + sign * step));
  el.scrollTo({left: document.documentElement.dir === 'rtl' ? -next : next, behavior:'smooth'});
 }

 // Auto-advance (PR #67): every 30 seconds the track steps one card
 // forward on its own — only when there are more cards than fit — wrapping
 // back to the first card at the end. Pauses on hover/focus/touch and for a
 // few seconds after any manual navigation; respects reduced motion.
 useEffect(()=>{
  if(layout !== 'carousel' || !canScroll || places.length < 2) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const id = window.setInterval(()=>{
   if(pausedRef.current || document.hidden) return;
   const el = trackRef.current; if(!el) return;
   const max = Math.max(0, el.scrollWidth - el.clientWidth); if(max <= 0) return;
   const card = el.querySelector<HTMLElement>('.sug-card');
   const step = (card?.offsetWidth ?? 300) + 20;
   const rtl = document.documentElement.dir === 'rtl';
   const cur = rtl ? -el.scrollLeft : el.scrollLeft;
   const next = cur >= max - 8 ? 0 : Math.min(max, cur + step);
   el.scrollTo({left: rtl ? -next : next, behavior: 'smooth'});
  }, 30000);
  return ()=>{ window.clearInterval(id); window.clearTimeout(resumeTimerRef.current); };
 },[layout, canScroll, places.length]);

 if(places.length === 0) return null;

 const renderCard = (p:SuggestedPlace) => {
  const hasPhoto = p.imageCount > 0;
  const photo = `/api/places/${p.id}/image?n=0&v=2`;
  const openStatus = computeOpenStatus(p.openingHours ?? undefined);
  return <article key={p.id} className="sug-card">
   <div className="sug-media">
    <span className="sug-photo">{hasPhoto ? <img src={photo} alt={`صورة ${p.name}`} loading="lazy" width={800} height={450}/> : <span className={`reviewed-placeholder reviewed-placeholder-${p.category} sug-fallback`} style={{background: fallbackBackground(p.category, p.id)}} role="img" aria-label="صورة توضيحية للمكان"><CategoryIcon category={p.category} size={54}/><span className="sug-fallback-mark" aria-hidden="true"><CategoryIcon category={p.category} size={120}/></span><span className="sug-fallback-word" aria-hidden="true">{CATEGORY_LABELS[p.category]}</span></span>}</span>
    <span className="sug-chips">
     <span className="sug-chip">شبين الكوم</span>
     {openStatus.state !== 'unknown' && <span className={`sug-chip sug-open-chip${openStatus.state === 'closed' ? ' is-closed' : ''}`}>{openStatus.label}</span>}
    </span>
    <span className="sug-circle" aria-hidden="true">{hasPhoto ? <img src={photo} alt="" loading="lazy"/> : <CategoryIcon category={p.category} size={26}/>}</span>
   </div>
   <div className="sug-body">
    <h3 className="sug-name"><Link href={`/catalog/${p.id}`}>{p.name}</Link></h3>
    {p.description && <p className="sug-desc">{p.description}</p>}
    <div className="sug-foot">
     <span className="sug-cat"><span className="sug-cat-icon"><CategoryIcon category={p.category}/></span>{CATEGORY_LABELS[p.category]}</span>
     <span className="sug-actions">
      {p.phone&&<a className="sug-act-btn" href={`tel:${p.phone.replace(/[^\d+]/g,'')}`} aria-label={`اتصال بـ ${p.name}`}><Phone size={17}/></a>}
      {((typeof p.latitude==='number'&&typeof p.longitude==='number')||p.address)&&<a className="sug-act-btn is-dir" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(typeof p.latitude==='number'&&typeof p.longitude==='number'?`${p.latitude},${p.longitude}`:(p.address||''))}`} target="_blank" rel="noreferrer" aria-label={`الاتجاهات إلى ${p.name}`}><Navigation size={17}/></a>}
      {onRemove
       ? <button type="button" className="sug-remove" onClick={()=>onRemove(p.id)} aria-label={`إزالة ${p.name} من المحفوظات`}><Trash2 size={17}/></button>
       : <FavoriteButton id={p.id}/>}
      <Link className="sug-view" href={`/catalog/${p.id}`} aria-label={`عرض تفاصيل ${p.name}`}><Search size={17}/></Link>
     </span>
    </div>
   </div>
  </article>;
 };

 if(layout === 'grid') return <div className="sug-grid">{places.map(renderCard)}</div>;

 return <div className="sug-carousel" onPointerEnter={()=>setPaused(true)} onPointerLeave={()=>setPaused(false)} onPointerDown={()=>pokePause()} onWheel={()=>pokePause()} onFocus={()=>setPaused(true)} onBlur={()=>setPaused(false)}>
  <div className={`sug-track${canScroll ? '' : ' is-centered'}`} ref={trackRef}>
   {places.map(renderCard)}
  </div>
  {canScroll && pageCount > 1 && <div className="sug-dots" role="group" aria-label="اختيار شريحة الأماكن">
   {Array.from({length: pageCount}, (_, i) => <button key={i} type="button" className={i === page ? 'is-active' : ''} aria-label={`شريحة ${i + 1} من ${pageCount}`} aria-current={i === page ? 'true' : undefined} onClick={()=>goToPage(i)}/>)}
  </div>}
  {canScroll && <>
   <button type="button" className="sug-arrow sug-arrow-start" onClick={()=>{stepBy(-1); pokePause();}} aria-label="الأماكن المقترحة السابقة"><ChevronRight size={24} strokeWidth={2.4}/></button>
   <button type="button" className="sug-arrow sug-arrow-end" onClick={()=>{stepBy(1); pokePause();}} aria-label="الأماكن المقترحة التالية"><ChevronLeft size={24} strokeWidth={2.4}/></button>
  </>}
 </div>;
}
