'use client';
import {useState} from 'react';

const AR_DIGITS = ['١', '٢', '٣', '٤'];

// Published-photo gallery for a reviewed place: one large image plus
// thumbnails. Photos come from the public place-image endpoint (published
// places only); the count is the real published image count.
export default function PlaceGallery({placeId, name, count}:{placeId:string; name:string; count:number}){
 const total = Math.max(1, Math.min(4, count));
 const [active, setActive] = useState(0);
 const src = (n:number) => `/api/places/${placeId}/image?n=${n}`;
 return <div className="pd-gallery">
  <div className="pd-gallery-main">
   <img key={active} src={src(active)} alt={total > 1 ? `صورة ${name} ${AR_DIGITS[active] ?? active + 1}` : `صورة ${name}`} width={1200} height={800}/>
   {total > 1 && <span className="pd-gallery-counter" aria-hidden="true">{AR_DIGITS[active] ?? active + 1} / {AR_DIGITS[total - 1] ?? total}</span>}
  </div>
  {total > 1 && <div className="pd-gallery-thumbs" role="group" aria-label={`صور ${name}`}>
   {Array.from({length: total}, (_, i) =>
    <button type="button" key={i} className={i === active ? 'is-active' : ''} aria-pressed={i === active} aria-label={`عرض الصورة ${AR_DIGITS[i] ?? i + 1} من ${AR_DIGITS[total - 1] ?? total}`} onClick={() => setActive(i)}>
     <img src={src(i)} alt="" loading="lazy" width={160} height={120}/>
    </button>)}
  </div>}
 </div>;
}
