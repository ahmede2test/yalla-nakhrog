import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import { publicCatalog } from '@/lib/server/catalog';
import { ArrowLeft, BadgeCheck, BookOpen, Coffee, Gamepad2, MapPin, Smartphone, Sparkles, UserPlus, UtensilsCrossed } from 'lucide-react';

export const metadata: Metadata = {
 alternates: { canonical: '/about' }, title: 'من نحن | يلا نخرج', description: 'تعرّف على فكرة يلا نخرج ودليل الخروجات الموثّق في شبين الكوم والمنوفية — انضم لنا الآن واكتشف أهمية المنصة لأصحاب الأماكن وأقسامها.' };
export const dynamic = 'force-dynamic';

const CATS = [
 { key: 'restaurant', name: 'مطاعم', param: 'مطاعم', Icon: UtensilsCrossed, hint: 'أكلات ومأكولات شبين' },
 { key: 'cafe', name: 'كافيهات', param: 'كافيهات', Icon: Coffee, hint: 'قهوة وجلسات لطيفة' },
 { key: 'entertainment', name: 'ترفيه', param: 'ترفيه', Icon: Gamepad2, hint: 'خروجات وأنشطة' },
];

export default async function AboutPage() {
 let rows: { category?: unknown }[] = [];
 try { rows = await publicCatalog(); } catch { rows = []; }
 const placeCount = rows.length;
 const countFor = (key: string) => rows.filter((p) => String(p.category) === key).length;

 return <>
  <SiteHeader realCatalog />
  <main className="info-page">

   {/* Hero — same shape as the reference: platform name + story + CTA, visual on the other side */}
   <section className="info-hero">
    <div className="info-wrap info-hero-grid">
     <div>
      <span className="info-kicker"><Sparkles size={16} /> حكايتنا لسه بتبدأ</span>
      <h1>يلا نخرج<br /><em>من شبين الكوم، ولكل حبايبها.</em></h1>
      <p>يلا نخرج هي المنصة الأولى لتوثيق أماكن الخروج في شبين الكوم والمنوفية، ودليل الأماكن المعروفة والمميزة مع تقديم معلومات الاتصال والعناوين والمواعيد والصور التي تبحث عنها في مكان واحد.</p>
      <p>تقدم منصة يلا نخرج تجربة استخدام سهلة لكل مستخدميها، حيث يمكنك الاطلاع على كافة معلومات الأماكن التي تبحث عنها وبكل سهولة يمكنك التواصل مع الأماكن من خلال الرسائل المباشرة أو الاتصال بالهاتف، وأيضًا روابط حسابات السوشيال ميديا الخاصة بكل مكان.</p>
      <Link className="info-primary" href="/explore">استكشف الأماكن <ArrowLeft size={18} /></Link>
      <div className="about-stats">
       <div><b>{placeCount > 0 ? placeCount.toLocaleString('ar-EG') : '—'}</b><span>مكان منشور بعد المراجعة</span></div>
       <div><b>٣</b><span>تصنيفات: مطاعم وكافيهات وترفيه</span></div>
       <div><b dir="ltr">100%</b><span>مراجعة بشرية قبل النشر</span></div>
      </div>
     </div>
     <div className="info-art" role="img" aria-label="صورة توضيحية لجلسة وخروجة">
      <span><MapPin size={16} /> شبين الكوم · المنوفية</span>
      <small>صورة توضيحية</small>
     </div>
    </div>
   </section>

   {/* Join us — three doors like the reference */}
   <section className="info-wrap info-section about-join">
    <h2>انضم لنا الآن</h2>
    <p>سجّل دخول الآن إذا كنت مستخدمًا أو صاحب مكان، ويمكنك الضغط على «دليل الاستخدام» لمعرفة مميزات التصفح داخل الموقع والبحث بشكل سهل، أو الضغط على «دليل إضافة مكان» إذا كنت صاحب مكان أو مشروع وتريد إضافة مكانك بشكل احترافي على منصة يلا نخرج.</p>
    <div className="about-join-btns">
     <Link className="info-primary" href="/account"><UserPlus size={18} /> تسجيل حساب</Link>
     <Link className="info-secondary" href="/guide"><BookOpen size={18} /> دليل الاستخدام</Link>
     <Link className="info-primary" href="/add-place"><MapPin size={18} /> دليل إضافة مكان</Link>
    </div>
   </section>

   {/* Why it matters for place owners — framed box like the reference */}
   <section className="info-wrap info-section about-tight">
    <div className="about-owner-box">
     <h2>أهمية يلا نخرج لأصحاب الأماكن والمشاريع</h2>
     <p>نقدم تجربة مميزة لأصحاب الأماكن والمشاريع من حيث طريقة عرض التفاصيل الكاملة عن المكان، مما يزيد سهولة وصول العملاء المحتملين ومعرفة الخدمات والعروض التي يقدمها المكان، وأيضًا إمكانيات تواصل متعددة تسهل عمليات الشراء والحجز والطلب، مع العديد من الميزات التسويقية والإعلانية التي يحصل عليها صاحب المكان. لمعرفة المزيد اضغط على <Link href="/guide">دليل إضافة مكان</Link>.</p>
     <Link className="info-primary" href="/add-place"><BadgeCheck size={18} /> ضيف مكانك</Link>
    </div>
   </section>

   {/* Place sections — icon tiles with live counts from the real catalog */}
   <section className="info-wrap info-section about-tight">
    <div className="about-cats-head">
     <h2>أقسام الأماكن</h2>
     <p>عرض جميع الأقسام المتاحة على شبكة يلا نخرج في شبين الكوم والمنوفية</p>
    </div>
    <div className="about-cats">
     {CATS.map(({ key, name, param, Icon, hint }) => {
      const count = countFor(key);
      return (
       <Link key={key} className="about-cat" href={`/explore?category=${encodeURIComponent(param)}`}>
        <Icon size={38} strokeWidth={1.4} />
        <h3>{name}</h3>
        <span>{hint}</span>
        <span className="about-cat-count">{count > 0 ? `${count.toLocaleString('ar-EG')} مكان منشور` : 'أماكن جديدة قريبًا'}</span>
        <em>تصفح القسم <ArrowLeft size={15} /></em>
       </Link>
      );
     })}
    </div>
    <p className="about-cats-note">كل مكان في الأقسام دي بيعدّي على مراجعة بشرية قبل النشر — وبنكبّر الشبكة مكان مكان.</p>
   </section>

   {/* App band — mirrors the reference footer band, adapted to our PWA install */}
   <section className="info-wrap about-band-wrap">
    <div className="about-band">
     <h2>حمّل التطبيق وخلّيه دليلك في كل خروجاتك ومشاويرك</h2>
     <p>يلا نخرج بيشتغل كتطبيق من المتصفح على أندرويد وآيفون من غير تحميل من متجر — ثبّته مرة واحدة وهيفتح كامل الشاشة من أيقونة على موبايلك، وبيتحدّث لوحده مع كل جديد.</p>
     <div className="about-band-btns">
      <Link className="about-band-btn" href="/guide#install-app"><Smartphone size={18} /> التثبيت على أندرويد</Link>
      <Link className="about-band-btn is-ghost" href="/guide#install-app"><Smartphone size={18} /> التثبيت على آيفون</Link>
     </div>
     <p className="about-band-note">الشرح المصوّر خطوة بخطوة موجود في دليل الاستخدام</p>
    </div>
   </section>

  </main>
 </>;
}
