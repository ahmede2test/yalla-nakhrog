import Link from 'next/link';
import {BadgeCheck, ArrowLeft} from 'lucide-react';

// إعلان شريك النجاح: صورة المكان + كلام + زرار — يبان زي إعلان حقيقي مش سطر.
export default function PartnerStrip({place}: {place: {id: string; name: string; description?: string; image?: string | null} | null}) {
  if (!place) return null;
  return (
    <Link href={`/catalog/${place.id}`} className="partner-strip" aria-label={`شريك النجاح: ${place.name}`}>
      {place.image
        ? <span className="partner-strip-photo"><img src={place.image} alt={`صورة ${place.name}`} loading="lazy"/></span>
        : <span className="partner-strip-mark" aria-hidden="true"><BadgeCheck size={30}/></span>}
      <span className="partner-strip-body">
        <span className="partner-strip-tag"><BadgeCheck size={14}/> شريك النجاح</span>
        <b className="partner-strip-name">{place.name}</b>
        {place.description && <span className="partner-strip-desc">{place.description.slice(0, 80)}</span>}
      </span>
      <span className="partner-strip-go">شوف المكان <ArrowLeft size={16}/></span>
    </Link>
  );
}
