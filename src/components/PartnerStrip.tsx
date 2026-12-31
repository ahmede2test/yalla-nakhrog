import Link from 'next/link';
import {BadgeCheck, ArrowLeft, Wifi, Bike, Car, Sun, CreditCard, Users} from 'lucide-react';

const FEATURES: {re: RegExp; label: string; icon: typeof Wifi}[] = [
  {re: /واي ?فاي|wifi/i, label: 'واي فاي', icon: Wifi},
  {re: /توصيل|دليفري/, label: 'توصيل', icon: Bike},
  {re: /باركينج|باركنج|جراج/, label: 'باركينج', icon: Car},
  {re: /خارجية|خارجي|خارجى/, label: 'قعدة خارجية', icon: Sun},
  {re: /بطاقا|فيزا|دفع/, label: 'دفع بالبطاقة', icon: CreditCard},
  {re: /عائلات|أطفال|اطفال/, label: 'مناسب للعائلات', icon: Users},
];

export default function PartnerStrip({place}: {place: {id: string; name: string; description?: string; features?: string[] | null} | null}) {
  if (!place) return null;
  const text = [place.description ?? '', ...(place.features ?? [])].join(' ');
  const chips = FEATURES.filter((f) => f.re.test(text)).slice(0, 4);
  return (
    <Link href={`/catalog/${place.id}`} className="partner-strip" aria-label={`شريك النجاح: ${place.name}`}>
      <span className="partner-strip-photo"><img src={`/api/places/${place.id}/image?n=0&w=480`} alt={`صورة ${place.name}`} loading="lazy"/></span>
      <span className="partner-strip-body">
        <span className="partner-strip-tag"><BadgeCheck size={14}/> شريك النجاح</span>
        <b className="partner-strip-name">{place.name}</b>
        {chips.length > 0 && (
          <span className="partner-strip-chips">
            {chips.map(({label, icon: Icon}) => (
              <span key={label} className="ps-chip"><Icon size={13}/> {label}</span>
            ))}
          </span>
        )}
      </span>
      <span className="partner-strip-go">شوف المكان <ArrowLeft size={16}/></span>
    </Link>
  );
}
