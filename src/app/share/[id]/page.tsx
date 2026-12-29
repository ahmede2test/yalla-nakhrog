import type {Metadata} from 'next';
import Link from 'next/link';
import {z} from 'zod';
import {catalogDetail, catalogEnabled} from '@/lib/server/catalog';
import {typeLabel} from '@/lib/seo';

/*
 * /share/<id> — صفحة خفيفة مخصوصة لكارت المعاينة في واتساب.
 * واتساب بيقرأ وسوم Open Graph من أول صفحة بيرد عليها السيرفر، ولو اللينك
 * كان بيوجّه (redirect) بيروح للصفحة النهائية. عشان كده الصفحة دي بترد 200
 * على طول بهادوس OG كاملة وصورة المكان، وبعد ثانية بتحوّل الزائر لصفحة المكان
 * الحقيقية. بتحمّل أسرع من صفحة المكان بكتير، فالكراولر مش بيستنى.
 */

const SITE = 'https://yalla-nakhrog.vercel.app';

type Place = {
  id: string;
  name: string;
  category: 'restaurant' | 'cafe' | 'entertainment';
  categories?: ('restaurant' | 'cafe' | 'entertainment')[] | null;
  address: string;
  description: string;
  imageCount?: number;
  image_count?: number;
};

async function load(id: string): Promise<Place | null> {
  try {
    const pid = z.string().uuid().safeParse(id);
    if (!pid.success || !catalogEnabled()) return null;
    const place = (await catalogDetail(pid.data)) as Place | null;
    return place && place.name ? place : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({params}: {params: Promise<{id: string}>}): Promise<Metadata> {
  const place = await load((await params).id);
  if (!place) return {title: 'يلا نخرج', robots: {index: false, follow: false}};
  const catAr = `${typeLabel(place.category, place.categories)} في شبين الكوم`;
  const title = `${place.name} — ${catAr}`;
  const rawDesc = (place.description || '').trim().replace(/\s+/g, ' ');
  const description = (`${place.name} — ${catAr}${place.address ? `، ${place.address}` : ''}. ${rawDesc || 'شوف الصور والمواعيد ورقم التواصل على يلا نخرج.'}`).replace(/\s+/g, ' ').slice(0, 160);
  const hasImg = (place.imageCount ?? place.image_count ?? 0) > 0;
  // بدون w: السيرفر بيرجّع الصورة الأصلية (JPEG/PNG) — واتساب مش بيعرض WebP في كارت المعاينة.
  const img = `${SITE}/api/places/${place.id}/image?n=0&v=2`;
  return {
    title,
    description,
    robots: {index: false, follow: true},
    openGraph: {
      type: 'website',
      locale: 'ar_EG',
      url: `${SITE}/share/${place.id}`,
      siteName: 'يلا نخرج',
      title,
      description,
      ...(hasImg ? {images: [{url: img, alt: `صورة ${place.name}`}]} : {}),
    },
    twitter: {card: 'summary_large_image', title, description, ...(hasImg ? {images: [img]} : {})},
  };
}

export default async function SharePage({params}: {params: Promise<{id: string}>}) {
  const {id} = await params;
  const place = await load(id);
  const target = `/catalog/${id}`;
  if (!place) return <main style={{padding: 32, fontFamily: 'system-ui, sans-serif', textAlign: 'center'}}>
    <p>الصفحة غير متاحة.</p>
    <Link href="/explore">استكشف الأماكن</Link>
  </main>;
  return <main dir="rtl" style={{minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#fffaf4', fontFamily: 'system-ui, sans-serif', padding: 24}}>
    <meta httpEquiv="refresh" content={`0;url=${target}`}/>
    <link rel="canonical" href={`${SITE}${target}`}/>
    <div style={{textAlign: 'center', maxWidth: 420}}>
      <div style={{width: 72, height: 72, borderRadius: '50%', background: '#f3eee6', margin: '0 auto 14px', overflow: 'hidden'}}>
        <img src={`/api/places/${id}/image?n=0&v=2&w=144`} alt="" width={72} height={72} style={{width: '100%', height: '100%', objectFit: 'cover'}}/>
      </div>
      <h1 style={{fontSize: 20, margin: '0 0 6px', color: '#292c29'}}>{place.name}</h1>
      <p style={{fontSize: 13, color: '#7d726b', margin: '0 0 18px'}}>بنفتحلك صفحة المكان على يلا نخرج…</p>
      <a href={target} style={{display: 'inline-block', background: '#8b3034', color: '#fff', borderRadius: 12, padding: '12px 22px', fontWeight: 800, textDecoration: 'none'}}>افتح صفحة المكان</a>
    </div>
  </main>;
}
