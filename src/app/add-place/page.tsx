import type { Metadata } from 'next';
import Link from 'next/link';
import {Camera,ClipboardCheck,UserPlus} from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import {journeyPreviewEnabled} from '@/lib/server/journey';
import {enabled} from '@/lib/server/drafts';
import {reviewEnabled} from '@/lib/server/reviews';
import {liveEnabled} from '@/lib/server/live';
export const dynamic='force-dynamic';
export const metadata: Metadata = { title: 'ضيف مكانك | يلا نخرج', description: 'عندك مطعم أو كافيه في شبين الكوم؟ املأ بيانات مكانك وابعته للمراجعة عشان يظهر في دليل يلا نخرج ويوصل لزوّار أكتر.', alternates: { canonical: '/add-place' } };
export default function AddPlace(){
 if(liveEnabled()){
  return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="addplace-hero"><div>
   <span className="catalog-kicker">لأصحاب الأماكن</span><h1>مكانك يستاهل <em>يتعرف عليه الناس.</em></h1>
   <p>سجّل حسابك، أضف بيانات مكانك وصوره (الاسم والنوع والعنوان والهاتف والمواعيد والنبذة وحتى ٤ صور)، وأرسله للمراجعة. بعد موافقة فريقنا هتظهر بيانات مكانك وصورك في دليل يلا نخرج وعلى الخريطة.</p>
   <p>وتقدر كمان تستورد أماكن كتير مرة واحدة من ملف CSV من مساحة صاحب المكان.</p>
   <div className="addplace-ctas"><Link className="guide-cta" href="/owner">ابدأ إضافة مكانك</Link><Link className="addplace-ghost" href="/guide">شوف دليل الاستخدام الأول</Link></div>
  </div><div className="addplace-hero-media"><img src="/images/hero-local-800.webp" alt="أجواء كافيهات شبين الكوم" width={800} height={450}/><span className="addplace-badge">شبين الكوم • المنوفية</span></div></div>
  <div className="addplace-steps">
   <section className="addplace-step"><div className="addplace-step-icon"><UserPlus size={34}/></div><h3>١) أنشئ حسابك</h3><p>سجّل من <Link href="/account">صفحة الحساب</Link> بالإيميل، واختار <strong>«صاحب مكان»</strong> في «اختر نوع الحساب» — وبعدها تقدر تضيف أماكنك على طول من غير موافقة حد.</p></section>
   <section className="addplace-step"><div className="addplace-step-icon"><Camera size={34}/></div><h3>٢) أضف بيانات مكانك وصوره</h3><p>من <Link href="/owner">مساحة صاحب المكان</Link> املأ الاسم والنوع والعنوان والهاتف والمواعيد والنبذة، حدّد موقعه على الخريطة، وارفع حتى ٤ صور.</p></section>
   <section className="addplace-step"><div className="addplace-step-icon"><ClipboardCheck size={34}/></div><h3>٣) نراجع وننشر</h3><p>ابعت طلبك للمراجعة. الموافقة بتنشر مكانك في الدليل والخريطة بالصور، والرفض بيوصلك بسبب واضح تقدر تعدّل على أساسه.</p></section>
  </div>
  </div></main></>;
 }
 if(productionRuntime())return <><SiteHeader/><ServiceNotReady title="إضافة الأماكن غير متاحة حاليًا" description="خدمة أصحاب الأماكن لسه تحت التجهيز."/></>;
 const connectedPreview=journeyPreviewEnabled()&&enabled()&&reviewEnabled();
 return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-hero"><div>
  <span className="catalog-kicker">لأصحاب الأماكن</span><h1>مكانك يستاهل <em>يتعرف عليه الناس.</em></h1>
  <p>خلي تفاصيل مكانك أقرب للناس، وجرّب رحلة الإضافة خطوة بخطوة.</p>
  {connectedPreview?<p>نسخة تجريبية: لا تدخل بيانات حقيقية. قد تُحفظ مسودة الاختبار وتُرسل للمراجعة في بيئة الاختبار.</p>:<p>مثال توضيحي فقط: لا تدخل بيانات حقيقية، ولن يُرسل أو يُنشر أي طلب.</p>}
  <Link href="/add-place/form">ابدأ التجربة ←</Link>
 </div></div></div></main></>;
}
