import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {z} from 'zod';
import QRCode from 'qrcode';
import {catalogDetail,catalogEnabled} from '@/lib/server/catalog';
import {whatsappLink} from '@/lib/amenities';
import {typeLabel} from '@/lib/seo';
import PrintButton from '@/components/PrintButton';

/*
 * بطاقة المكان — ورقة واحدة جاهزة للطباعة (A5) فيها QR بيوصل لصفحة المكان.
 * دي الحاجة الملموسة اللي بنسلّمها لصاحب المكان في الزيارة: يحطها على
 * الكاشير أو الترابيزة، وأي زبون يمسحها يشوف الصور والمواعيد ويتصل أو
 * يبعت واتساب. مفيش أي بيانات مخترعة — كلها من صفحة المكان المنشورة.
 */
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const SITE = 'https://yalla-nakhrog.vercel.app';

export const metadata: Metadata = {
  title: 'بطاقة المكان للطباعة | يلا نخرج',
  robots: { index: false, follow: false },
};

type CardPlace = {
  id: string;
  name: string;
  category: 'restaurant' | 'cafe' | 'entertainment';
  categories?: string[] | null;
  address?: string;
  phone?: string | null;
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const parsed = z.string().uuid().safeParse((await params).id);
  if (!parsed.success || !catalogEnabled()) notFound();
  const place = (await catalogDetail(parsed.data).catch(() => null)) as CardPlace | null;
  if (!place || !place.name) notFound();

  const url = `${SITE}/catalog/${place.id}`;
  const qr = await QRCode.toString(url, {
    type: 'svg',
    margin: 1,
    width: 260,
    errorCorrectionLevel: 'M',
    color: { dark: '#292c29', light: '#ffffff' },
  });
  const wa = whatsappLink(place.phone, `أهلاً، وصلت لمكانكم من يلا نخرج: ${place.name}`);
  const pretty = url.replace('https://', '');

  return (
    <main className="qr-page" dir="rtl">
      <div className="qr-sheet">
        <header className="qr-head">
          <span className="qr-brand">
            <img src="/brand/icon.svg" width={38} height={38} alt="" />
            <span><b>يلا نخرج</b><small>YALLA NAKHROG</small></span>
          </span>
          <PrintButton />
        </header>

        <h1>{place.name}</h1>
        <p className="qr-cat">{typeLabel(place.category, place.categories ?? [place.category])} · شبين الكوم</p>
        {place.address && <p className="qr-addr">{place.address}</p>}

        {/* eslint-disable-next-line react/no-danger */}
        <div className="qr-box" dangerouslySetInnerHTML={{ __html: qr }} />

        <p className="qr-cta">امسح الكود تشوف الصور والمواعيد وتوصل للمكان</p>

        {place.phone && (
          <div className="qr-actions">
            <a className="qr-act is-call" href={`tel:${place.phone}`}>اتصال <b dir="ltr">{place.phone}</b></a>
            {wa && <a className="qr-act is-wa" href={wa} target="_blank" rel="noreferrer">واتساب <b dir="ltr">{place.phone}</b></a>}
          </div>
        )}

        <footer className="qr-foot" dir="ltr">{pretty}</footer>
      </div>
    </main>
  );
}
