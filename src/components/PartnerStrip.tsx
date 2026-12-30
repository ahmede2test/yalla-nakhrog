import Link from 'next/link';
import {BadgeCheck, ArrowLeft} from 'lucide-react';

// شريط شريك النجاح: أول حاجة بعد البحث في الرئيسية — أعلى مكان يشوفه
// الزائر من غير ما يزحم الهيدر أو التاب بار. مش ثابت (مش sticky) عشان
// مياكلش مساحة القراءة، لكنه أول بلوك محتوى بعد البحث.
export default function PartnerStrip({place}: {place: {id: string; name: string; description?: string} | null}) {
  if (!place) return null;
  return (
    <Link href={`/catalog/${place.id}`} className="partner-strip" aria-label={`شريك النجاح: ${place.name}`}>
      <span className="partner-strip-tag"><BadgeCheck size={15}/> شريك النجاح</span>
      <span className="partner-strip-text"><b>{place.name}</b>{place.description ? ` — ${place.description.slice(0, 70)}` : ''}</span>
      <span className="partner-strip-go">شوف المكان <ArrowLeft size={15}/></span>
    </Link>
  );
}
