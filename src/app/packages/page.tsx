import type {Metadata} from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import {Crown, Check, Phone, MessageCircle, Sparkles, ArrowLeft} from 'lucide-react';
import {SITE_PHONE_DISPLAY, SITE_PHONE_TEL, SITE_WHATSAPP} from '@/lib/site-contact';
import {readSitePhone} from '@/lib/server/site-settings';

export const metadata: Metadata = {
  alternates: {canonical: '/packages'},
  title: 'باقات إعلان أصحاب المطاعم والكافيهات في شبين الكوم | يلا نخرج',
  description: 'باقات يلا نخرج لأصحاب الأماكن: إدراج مجاني بالكامل، وباقة مميّزة للظهور الأول وشريك النجاح للمكان الثابت. بدون عمولة.',
};

const rows: [string, string, string, string][] = [
  ['صفحة مكان كاملة (صور + وصف + مواعيد)', '✓', '✓', '✓'],
  ['ظهور في البحث والخريطة والتصنيفات', '✓', '✓', '✓'],
  ['منيو بأصناف وأسعار أو صورة / PDF', '✓', '✓', '✓'],
  ['طلبات وحجوزات بكود + تحويل واتساب', '✓', '✓', '✓'],
  ['ترتيب أول في الرئيسية والتصنيفات', '—', '✓', '✓'],
  ['شارة «مكان مميّز»', '—', '✓', '✓'],
  ['مكان ثابت في الواجهة + بانر داخل الدليل', '—', '—', '✓'],
  ['أولوية عرض العروض والمناسبات', '—', '—', '✓'],
  ['شارة «موثّق» الزرقاء (توثيق الملكية)', '٢٩٩ ج مرة واحدة', 'مجانًا', 'مجانًا'],
];

export default async function PackagesPage() {
  const phone = await readSitePhone();
  const tel = `tel:+2${phone}`;
  const wa = SITE_WHATSAPP('عايز أعرف تفاصيل باقات يلا نخرج لمكاني');
  return <><SiteHeader realCatalog/><main className="info-page">
    <a href={SITE_WHATSAPP('عايز أعرف الباقات')} target="_blank" rel="noreferrer" className="pkg-banner">
      <span className="pkg-banner-tag">عرض الإطلاق</span>
      <span className="pkg-banner-text"><b>أول ٢٠ مكان مجانًا بالكامل</b> — الإدراج والمنيو والطلبات. والتوثيق الأزرق <b>٢٩٩ ج مرة واحدة</b> أو <b>مجانًا</b> مع الباقة المميّزة.</span>
      <span className="pkg-banner-cta">كلّمنا واتساب</span>
    </a>
    <section className="info-hero"><div className="info-wrap">
      <span className="info-kicker"><Crown size={16}/> الباقات</span>
      <h1>باقات <em>يلا نخرج</em></h1>
      <p>الإدراج مجاني بالكامل — الصفحة والمنيو والطلبات. الباقات المدفوعة بتزيد <strong>الظهور</strong> بس، ومفيش أي عمولة على طلباتك.</p>
      <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:14}}>
        <a className="info-primary" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={17}/> اطلب الباقة على واتساب</a>
        <a className="pkg-phone" href={tel} aria-label={`اتصل بينا على ${phone}`}><span className="pkg-phone-ic"><Phone size={16}/></span><span className="pkg-phone-num">{phone}</span></a>
      </div>
    </div></section>

    <section className="info-wrap info-section">
      <div className="pkg-who-head"><span className="info-kicker"><Sparkles size={15}/> اختار على قدّك</span><h2>إنت مين في التلاتة دول؟</h2><p>مش لازم تدفع عشان تبدأ. ابدأ مجاني، ولما تحس إن المكان محتاج ناس أكتر — اطلع باقة.</p></div><div className="adv-grid">
        <article className="adv-pack">
          <h3>الأساسي</h3>
          <p className="adv-price">مجاني</p><p className="adv-who"><span>لمين؟</span> لصاحب مكان جديد عايز يشوف بنفسه إن الحاجة بتنفع قبل ما يدفع مليم.</p>
          <ul>
            <li><Check size={15}/> صفحة كاملة بصورك ومواعيدك</li>
            <li><Check size={15}/> منيو بأصناف وأسعار أو صورة/PDF</li>
            <li><Check size={15}/> استقبال طلبات وحجوزات بكود</li>
          </ul>
          <Link className="info-secondary adv-cta" href="/add-place">أضف مكانك مجانًا</Link>
        </article>
        <article className="adv-pack is-featured">
          <span className="adv-badge">الأكثر طلبًا</span>
          <h3>المميّز</h3>
          <p className="adv-price">٤٩٩ ج <small>/ شهريًا</small></p><p className="adv-who"><span>لمين؟</span> لمكان شغال وعايز ناس أكتر تشوفه — يطلع الأول قبل اللي جنبه.</p>
          <ul>
            <li><Check size={15}/> كل مزايا الأساسي</li>
            <li><Check size={15}/> ترتيب أول في الرئيسية والتصنيفات</li>
            <li><Check size={15}/> شارة «مكان مميّز» على كارتك</li>
          </ul>
          <a className="info-primary adv-cta" href={SITE_WHATSAPP('عايز فعّل باقة «المميّز» لمكاني')}>فعّل المميّز</a>
        </article>
        <article className="adv-pack">
          <h3>شريك النجاح</h3>
          <p className="adv-price">١٤٩٩ ج <small>/ شهريًا</small></p><p className="adv-who"><span>لمين؟</span> لمكان عايز يبني اسم كبير — أول حاجة في الرئيسية + التوثيق الأزرق مجانًا.</p>
          <ul>
            <li><Check size={15}/> كل مزايا المميّز</li>
            <li><Check size={15}/> مكان ثابت في الواجهة + بانر</li>
            <li><Check size={15}/> أولوية العروض والمناسبات</li>
          </ul>
          <a className="info-secondary adv-cta" href={SITE_WHATSAPP('عايز أعرف باقة «شريك النجاح»')}>كلّمنا على واتساب</a>
        </article>
      </div>
    </section>

    <section className="info-wrap info-section">
      <div className="info-section-heading">
        <span className="info-kicker"><Sparkles size={15}/> المقارنة</span>
        <h2>إيه اللي بيزيد بالظبط؟</h2>
      </div>
      <div className="pkg-table-wrap">
        <table className="pkg-table">
          <thead><tr style={{background:'#f7efe8',color:'#8b3034'}}>
            <th className="pkg-feature">الميزة</th>
            <th>أساسي</th>
            <th>مميّز</th>
            <th>شريك</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r[0]} style={{borderTop:'1px solid #f1e7e0'}}>
              <td className="pkg-feature">{r[0]}</td>
              {r.slice(1).map((c, i) => <td key={i} className={c === '—' ? 'is-no' : 'is-yes'}>{c}</td>)}
            </tr>)}
          </tbody>
        </table>
      </div>
      <p><Link className="info-secondary" href="/advertise"><ArrowLeft size={16}/> كل خدمات الإعلان</Link></p>
    </section>
  </main></>;
}
