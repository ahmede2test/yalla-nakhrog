import type {Metadata} from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import {Crown, Check, Phone, MessageCircle, Sparkles, ArrowLeft} from 'lucide-react';
import {SITE_PHONE_DISPLAY, SITE_PHONE_TEL, SITE_WHATSAPP} from '@/lib/site-contact';

export const metadata: Metadata = {
  alternates: {canonical: '/packages'},
  title: 'الباقات والأسعار | يلا نخرج',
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
];

export default function PackagesPage() {
  const wa = SITE_WHATSAPP('عايز أعرف تفاصيل باقات يلا نخرج لمكاني');
  return <><SiteHeader realCatalog/><main className="info-page">
    <section className="info-hero"><div className="info-wrap">
      <span className="info-kicker"><Crown size={16}/> الباقات</span>
      <h1>باقات <em>يلا نخرج</em></h1>
      <p>الإدراج مجاني بالكامل — الصفحة والمنيو والطلبات. الباقات المدفوعة بتزيد <strong>الظهور</strong> بس، ومفيش أي عمولة على طلباتك.</p>
      <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:14}}>
        <a className="info-primary" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={17}/> اطلب الباقة على واتساب</a>
        <a className="info-secondary" href={SITE_PHONE_TEL}><Phone size={17}/> {SITE_PHONE_DISPLAY}</a>
      </div>
    </div></section>

    <section className="info-wrap info-section">
      <div className="adv-grid">
        <article className="adv-pack">
          <h3>الأساسي</h3>
          <p className="adv-price">مجاني</p>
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
          <p className="adv-price">٤٩٩ ج <small>/ شهريًا</small></p>
          <ul>
            <li><Check size={15}/> كل مزايا الأساسي</li>
            <li><Check size={15}/> ترتيب أول في الرئيسية والتصنيفات</li>
            <li><Check size={15}/> شارة «مكان مميّز» على كارتك</li>
          </ul>
          <a className="info-primary adv-cta" href={SITE_WHATSAPP('عايز فعّل باقة «المميّز» لمكاني')}>فعّل المميّز</a>
        </article>
        <article className="adv-pack">
          <h3>شريك النجاح</h3>
          <p className="adv-price">١٤٩٩ ج <small>/ شهريًا</small></p>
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
      <div style={{overflowX:'auto',border:'1px solid #eee4df',borderRadius:16,background:'#fff'}}>
        <table style={{width:'100%',borderCollapse:'collapse',fontSize:14,minWidth:540}}>
          <thead><tr style={{background:'#f7efe8',color:'#8b3034'}}>
            <th style={{textAlign:'start',padding:'12px 14px',fontWeight:800}}>الميزة</th>
            <th style={{padding:'12px 14px',fontWeight:800}}>أساسي</th>
            <th style={{padding:'12px 14px',fontWeight:800}}>مميّز</th>
            <th style={{padding:'12px 14px',fontWeight:800}}>شريك</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r[0]} style={{borderTop:'1px solid #f1e7e0'}}>
              <td style={{padding:'11px 14px',textAlign:'start',fontWeight:700}}>{r[0]}</td>
              {r.slice(1).map((c, i) => <td key={i} style={{padding:'11px 14px',textAlign:'center',fontWeight:700,color: c === '—' ? '#c0b4ac' : '#128c4a'}}>{c}</td>)}
            </tr>)}
          </tbody>
        </table>
      </div>
      <p className="adv-note">الأسعار شهرية وقابلة للتغيير حسب حجم النشاط ومدة التعاقد — التفعيل بالتواصل مع إدارة يلا نخرج على {SITE_PHONE_DISPLAY}.</p>
      <p><Link className="info-secondary" href="/advertise"><ArrowLeft size={16}/> كل خدمات الإعلان</Link></p>
    </section>
  </main></>;
}
