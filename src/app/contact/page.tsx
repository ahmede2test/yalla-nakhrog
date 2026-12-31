import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import { ArrowLeft, HeartHandshake, MapPin, Megaphone, MessagesSquare, Phone } from 'lucide-react';
import { SITE_PHONE_DISPLAY, SITE_PHONE_TEL, SITE_WHATSAPP } from '@/lib/site-contact';
import { readSitePhone } from '@/lib/server/site-settings';

export const metadata: Metadata = {
 alternates: { canonical: '/contact' },
 title: 'اتصل بنا | يلا نخرج',
 description: 'تواصل مع فريق يلا نخرج: إضافة مكان، مساعدة في الاستخدام، وخدمات إعلانية وباقات لأصحاب الأماكن في شبين الكوم.',
};

export default async function ContactPage(){
 const phone = await readSitePhone();
 return <><SiteHeader realCatalog/><main className="info-page">
  <section className="info-hero"><div className="info-wrap">
   <span className="info-kicker"><Phone size={16}/> إحنا هنا</span>
   <h1>اتصل <em>بينا</em></h1>
   <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:14}}>
    <a className="info-primary" href={SITE_WHATSAPP('استفسار عن يلا نخرج')} target="_blank" rel="noreferrer">واتساب يلا نخرج</a>
    <a className="info-secondary" href={SITE_PHONE_TEL}>{phone}</a>
   </div>
   <p>عايز تضيف مكانك، أو عندك استفسار عن الدليل، أو مهتم بالخدمات الإعلانية؟ اختار الطريق الأسرع من الكروت اللي تحت — كل واحد بيوديك للي محتاجه على طول.</p>
  </div></section>
  <section className="info-wrap info-section">
   <div className="adv-grid">
    <Link className="adv-card adv-link-card" href="/add-place">
     <span className="adv-icon"><MapPin size={22}/></span>
     <h3>أضف مكانك</h3>
     <p>سجّل من صفحة الحساب واملأ بيانات مكانك وصوره وإحداثياته، وابعته للمراجعة في دقايق.</p>
     <span className="adv-go">ابدأ دلوقتي <ArrowLeft size={16}/></span>
    </Link>
    <Link className="adv-card adv-link-card" href="/guide">
     <span className="adv-icon"><MessagesSquare size={22}/></span>
     <h3>دليل ومساعدة</h3>
     <p>إجابات الأسئلة الشائعة وخطوات الاستخدام للزوار وأصحاب الأماكن والحسابات اليدوية.</p>
     <span className="adv-go">افتح الدليل <ArrowLeft size={16}/></span>
    </Link>
    <Link className="adv-card adv-link-card" href="/advertise">
     <span className="adv-icon"><Megaphone size={22}/></span>
     <h3>إعلانات وباقات</h3>
     <p>عايز مكانك يتشاف أكتر؟ شوف الخدمات الإعلانية والباقات وكلّمنا عن الباقة المناسبة ليك.</p>
     <span className="adv-go">شوف الباقات <ArrowLeft size={16}/></span>
    </Link>
   </div>
   <div className="info-note">
    <HeartHandshake size={18}/>
    <p>ملحوظة: عشان تتواصل مع مكان معيّن (حجز أو استفسار)، استخدم أزرار <strong>اتصل الآن</strong> و<strong>واتساب</strong> و<strong>ابعت رسالة</strong> في صفحة المكان نفسه — هتلاقيها كلها في <Link href="/explore">الدليل</Link>.</p>
   </div>
  </section>
 </main></>;
}
