import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import SuggestedPlaces, { type SuggestedPlace } from '@/components/SuggestedPlaces';
import { publicCatalog } from '@/lib/server/catalog';
import { readPlaceRatings } from '@/lib/server/place-reviews';
import { ArrowLeft, Sparkles } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
 alternates: { canonical: '/recommendations' },
 title: 'توصيات يلا نخرج | أماكن منتقاة في شبين الكوم',
 description: 'توصيات منتقاة من الأماكن المنشورة بعد المراجعة في يلا نخرج — كروت أماكن حقيقية من شبين الكوم من غير فلاتر.',
};

async function loadPlaces(): Promise<SuggestedPlace[]>{
 try{
  const [rows, ratings] = await Promise.all([publicCatalog() as unknown as Promise<Array<Record<string, unknown>>>, readPlaceRatings()]);
  return rows.map(p => ({
   id: String(p.id ?? ''),
   name: String(p.name ?? ''),
   category: (['restaurant', 'cafe', 'entertainment'].includes(String(p.category)) ? String(p.category) : 'cafe') as SuggestedPlace['category'],
   address: String(p.address ?? ''),
   description: typeof p.description === 'string' ? p.description : '',
   phone: typeof p.phone === 'string' && p.phone.trim() ? p.phone : undefined,
   imageCount: Number(p.imageCount ?? p.image_count ?? 0) || 0,
   openingHours: (p.openingHours ?? p.opening_hours ?? null) as SuggestedPlace['openingHours'],
   latitude: typeof p.latitude === 'number' ? p.latitude : null,
   longitude: typeof p.longitude === 'number' ? p.longitude : null,
   rating: ratings[String(p.id ?? '')]?.average ?? null,
   reviewCount: ratings[String(p.id ?? '')]?.count ?? 0,
  })).filter(p => p.id && p.name);
 }catch{
  return [];
 }
}

export default async function RecommendationsPage(){
 const places = await loadPlaces();
 return <><SiteHeader realCatalog/><main className="info-page">
  <section className="info-hero"><div className="info-wrap">
   <span className="info-kicker"><Sparkles size={16}/> منتقاة ليك</span>
   <h1>توصيات <em>يلا نخرج</em></h1>
   <p>أماكن منشورة ومراجَعة من شبين الكوم — نفس كروت الأماكن اللي في الواجهة، من غير فلاتر. اختار على مزاجك وافتح صفحة المكان للتفاصيل والخريطة والحجز.</p>
   <div className="info-links">
    <Link className="info-primary" href="/explore">استكشف كل الأماكن <ArrowLeft size={17}/></Link>
    <Link className="info-secondary" href="/add-place">أضف مكانك للتوصيات</Link>
   </div>
  </div></section>
  <section className="info-wrap info-section">
   {places.length
    ? <SuggestedPlaces places={places} layout="grid"/>
    : <div className="adv-empty">
       <h2>لسه بنجمّع التوصيات</h2>
       <p>أول الأماكن المنشورة هتظهر هنا بعد المراجعة. تقدر تستكشف الدليل دلوقتي أو تضيف مكانك.</p>
       <div className="info-links">
        <Link className="info-primary" href="/explore">استكشف الدليل</Link>
        <Link className="info-secondary" href="/add-place">أضف مكانك</Link>
       </div>
      </div>}
  </section>
 </main></>;
}
