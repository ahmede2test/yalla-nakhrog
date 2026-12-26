'use client';
import {useCallback,useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,X} from 'lucide-react';

const AR_DIGITS = ['١', '٢', '٣', '٤'];

// Published-photo gallery for a reviewed place: one large image, thumbnails,
// and a lightbox (click the photo) with prev/next, Esc and arrow keys.
// Photos come from the public place-image endpoint (published places only).
export default function PlaceGallery({placeId, name, count}:{placeId:string; name:string; count:number}){
 const total = Math.max(1, Math.min(4, count));
 const [active, setActive] = useState(0);
 const [open, setOpen] = useState(false);
 const src = (n:number) => `/api/places/${placeId}/image?n=${n}`;
 const go = useCallback((n:number)=>setActive(((n % total) + total) % total), [total]);

 useEffect(()=>{
  if(!open) return;
  const onKey = (e:KeyboardEvent)=>{
   if(e.key==='Escape') setOpen(false);
   else if(e.key==='ArrowLeft') go(active+1); // RTL: left arrow moves forward visually
   else if(e.key==='ArrowRight') go(active-1);
  };
  document.addEventListener('keydown', onKey);
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  return ()=>{document.removeEventListener('keydown', onKey);document.body.style.overflow = prevOverflow;};
 },[open,active,go]);

 return <div className="pd-gallery">
  <button type="button" className="pd-gallery-main" onClick={()=>setOpen(true)} aria-label={`تكبير صورة ${name} ${AR_DIGITS[active] ?? active + 1}`}>
   <img key={active} src={src(active)} alt={total > 1 ? `صورة ${name} ${AR_DIGITS[active] ?? active + 1}` : `صورة ${name}`} width={1200} height={800}/>
   {total > 1 && <span className="pd-gallery-counter" aria-hidden="true">{AR_DIGITS[active] ?? active + 1} / {AR_DIGITS[total - 1] ?? total}</span>}
  </button>
  {total > 1 && <div className="pd-gallery-thumbs" role="group" aria-label={`صور ${name}`}>
   {Array.from({length: total}, (_, i) =>
    <button type="button" key={i} className={i === active ? 'is-active' : ''} aria-pressed={i === active} aria-label={`عرض الصورة ${AR_DIGITS[i] ?? i + 1} من ${AR_DIGITS[total - 1] ?? total}`} onClick={() => setActive(i)}>
     <img src={src(i)} alt="" loading="lazy" width={160} height={120}/>
    </button>)}
  </div>}
  {open && <div className="pd-lightbox" role="dialog" aria-modal="true" aria-label={`صورة ${name} ${AR_DIGITS[active] ?? active + 1}`} onClick={()=>setOpen(false)}>
   <button type="button" className="pd-lightbox-close" onClick={()=>setOpen(false)} aria-label="إغلاق"><X size={22}/></button>
   {total > 1 && <button type="button" className="pd-lightbox-nav pd-lightbox-prev" onClick={e=>{e.stopPropagation();go(active-1);}} aria-label="الصورة السابقة"><ChevronRight size={24}/></button>}
   <img src={src(active)} alt={`صورة ${name} ${AR_DIGITS[active] ?? active + 1}`} onClick={e=>e.stopPropagation()}/>
   {total > 1 && <button type="button" className="pd-lightbox-nav pd-lightbox-next" onClick={e=>{e.stopPropagation();go(active+1);}} aria-label="الصورة التالية"><ChevronLeft size={24}/></button>}
   {total > 1 && <span className="pd-lightbox-counter" aria-hidden="true">{AR_DIGITS[active] ?? active + 1} / {AR_DIGITS[total - 1] ?? total}</span>}
  </div>}
 </div>;
}
