import Link from 'next/link';
import {Coffee, Gamepad2, MapPin, Phone, Search, UtensilsCrossed} from 'lucide-react';
import {FavoriteButton} from './CatalogFavorites';
import {computeOpenStatus, type OpeningHours} from '../lib/opening-hours';

export type SuggestedPlace = {
 id:string; name:string; category:'restaurant'|'cafe'|'entertainment';
 address:string; description:string; phone?:string; imageCount:number; openingHours?:OpeningHours|null;
};

export const CATEGORY_LABELS: Record<SuggestedPlace['category'], string> = {
 restaurant: 'مطعم', cafe: 'كافيه', entertainment: 'ترفيه',
};

function CategoryIcon({category, size = 17}:{category:SuggestedPlace['category']; size?:number}){
 return category === 'restaurant' ? <UtensilsCrossed size={size}/> : category === 'cafe' ? <Coffee size={size}/> : <Gamepad2 size={size}/>;
}

// Reference-style place card built only from real published data: the place's
// own first photo (or a category-tinted fallback panel), its category, and
// its phone when the owner provided one. No ratings/open-state are invented.
export default function SuggestedPlaces({places}:{places:SuggestedPlace[]}){
 return <div className="sug-grid">
  {places.map(p => {
   const hasPhoto = p.imageCount > 0;
   const photo = `/api/places/${p.id}/image?n=0`;
   const openStatus = computeOpenStatus(p.openingHours ?? undefined);
   return <article key={p.id} className="sug-card">
    <div className="sug-media">
     <span className="sug-photo">{hasPhoto ? <img src={photo} alt={`صورة ${p.name}`} loading="lazy" width={800} height={450}/> : <span className={`reviewed-placeholder reviewed-placeholder-${p.category} sug-fallback`} role="img" aria-label="صورة توضيحية للمكان"><CategoryIcon category={p.category} size={54}/></span>}</span>
     <span className="sug-chips">
      <span className="sug-chip">شبين الكوم</span>
      <span className="sug-chip">{CATEGORY_LABELS[p.category]}</span>
      {openStatus.state !== 'unknown' && <span className={`sug-chip sug-open-chip${openStatus.state === 'closed' ? ' is-closed' : ''}`}>{openStatus.label}</span>}
     </span>
     <span className="sug-circle" aria-hidden="true">{hasPhoto ? <img src={photo} alt="" loading="lazy"/> : <CategoryIcon category={p.category} size={26}/>}</span>
    </div>
    <div className="sug-body">
     <h3><Link href={`/catalog/${p.id}`}>{p.name}</Link></h3>
     {p.description && <p className="sug-desc">{p.description}</p>}
     {p.address && <p className="sug-address"><MapPin size={14}/> {p.address}</p>}
     {p.phone && <p className="sug-phone"><Phone size={14}/> <span dir="ltr">{p.phone}</span></p>}
     <div className="sug-foot">
      <span className="sug-cat"><span className="sug-cat-icon"><CategoryIcon category={p.category}/></span>{CATEGORY_LABELS[p.category]}</span>
      <span className="sug-actions">
       <FavoriteButton id={p.id}/>
       <Link className="sug-view" href={`/catalog/${p.id}`} aria-label={`عرض تفاصيل ${p.name}`}><Search size={17}/></Link>
      </span>
     </div>
    </div>
   </article>;
  })}
 </div>;
}
