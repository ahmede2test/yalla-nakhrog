import Link from 'next/link';
import {ChevronDown,KeyRound,Search,ShieldCheck,Store} from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';

function Faq({q,open=false,children}:{q:string;open?:boolean;children:React.ReactNode}){
 return <details className="faq-item" open={open}><summary>{q}<ChevronDown size={19}/></summary><p>{children}</p></details>;
}

export default function GuidePage(){return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap guide-wrap">
 <div className="guide-hero">
  <div className="guide-hero-text">
   <span className="catalog-kicker">دليل الاستخدام — شبين الكوم</span>
   <h1>كل يوزر ليه <em>شغله.</em></h1>
   <p>يلا نخرج دليل خروجات شبين الكوم والمنوفية. الأماكن بتظهر في الدليل وعلى الخريطة بعد ما صاحب المكان يبعتها ومدير الموقع يوافق عليها — بالصور والإحداثيات اللي صاحب المكان حدّدها بنفسه.</p>
   <Link className="guide-cta" href="/explore">استكشف الأماكن الآن</Link>
  </div>
  <div className="guide-faq">
   <h2>الأسئلة الشائعة</h2>
   <p className="guide-faq-intro">أكتر الأسئلة اللي بتوصلنا عن التسجيل ونشر الأماكن، وإجاباتها في مكان واحد.</p>
   <Faq q="لازم أعمل حساب عشان أتفرج على الدليل والخريطة؟" open>لا. التفرج والبحث وحفظ الأماكن على جهازك شغالين من غير حساب. الحساب لازم بس لو عايز تضيف مكانك أو تبعته للمراجعة.</Faq>
   <Faq q="إزاي أضيف مكاني؟">سجّل من <Link href="/account">صفحة الحساب</Link> — أي إيميل بيسجل بيبقى «صاحب مكان» فورًا. من <Link href="/owner">مساحة صاحب المكان</Link> املأ بيانات مكانك (الاسم، النوع، العنوان، الهاتف، المواعيد، النبذة، وإحداثيات الموقع اختياريًا من العنوان) وارفع حتى ٤ صور، وبعدين دوس «إرسال للمراجعة». تقدر كمان تستورد كذا مكان مرة واحدة من ملف CSV.</Faq>
   <Faq q="إمتى يظهر مكاني في الدليل وعلى الخريطة؟">بعد ما المدير يراجع طلبك ويوافق عليه. الموافقة بتنشر النسخة المرسلة كاملة — البيانات والصور والإحداثيات — في الدليل وعلى الخريطة. والرفض بيوصلك بسبب مكتوب تقدر تعدّل على أساسه وتبعت تاني.</Faq>
   <Faq q="صور مكاني هتظهر للعامة؟">الصور بتوصل المراجع مع الطلب الأول، وبعد الموافقة بتظهر مع المكان في الدليل وعلى الخريطة. النسخة المرسلة ثابتة: لو عدّلت مسودتك بعد الإرسال، الطلب اللي عند المراجع مش بيتغير.</Faq>
   <Faq q="عملولي حساب يدوي بكلمة سر مؤقتة، أعمل إيه؟">عند أول دخول حسابك بيكون مقفول: غيّر كلمة السر من داخل حسابك وسجّل دخول تاني بالكلمة الجديدة. بعد كده بتشتغل زي أي صاحب مكان بالظبط.</Faq>
  </div>
 </div>
 <div className="guide-features">
  <section className="guide-feature"><div className="guide-feature-icon"><Search size={38}/></div><h3>زائر بدون حساب</h3><p>يقدر يتفرج على الدليل والخريطة، يبحث بالاسم أو التصنيف (مطعم، كافيه، ترفيه)، ويشوف تفاصيل أي مكان منشور: العنوان والهاتف والمواعيد والوصف وصوره وموقعه على الخريطة. يقدر كمان يحفظ أماكن في «المحفوظات» على جهازه الحالي — من غير حساب، وبتختفي لو مسح بيانات المتصفح أو فتح من جهاز تاني.</p><Link className="guide-cta" href="/explore">استكشف الأماكن الآن</Link></section>
  <section className="guide-feature"><div className="guide-feature-icon"><Store size={38}/></div><h3>صاحب مكان</h3><p>أي حد يسجل من <Link href="/account">صفحة الحساب</Link> بيبقى «صاحب مكان» فورًا — مش مدير. من <Link href="/owner">مساحته</Link> يقدر يضيف أماكنه بالبيانات والصور والإحداثيات، يعدل أو يحذف مسوداته، يستورد أماكن كتير من ملف CSV، ويرسل كل مكان للمراجعة ويتابع حالة طلبه. النشر مش بيتم إلا بعد موافقة المدير، والرفض بيوصله بسبب مكتوب.</p><Link className="guide-cta" href="/add-place">أضف مكانك الآن</Link></section>
  <section className="guide-feature"><div className="guide-feature-icon"><KeyRound size={38}/></div><h3>عميل مشترك بحساب يدوي</h3><p>لو الإدارة عملت لك حساب يدوي بكلمة سر مؤقتة، حسابك بيكون مقفول أول مرة: لازم تغيّر كلمة السر من داخل حسابك وتسجل دخول تاني قبل ما تقدر تضيف أو تبعت أي مكان. بعد كده بتشتغل زي صاحب المكان بالظبط.</p><Link className="guide-cta" href="/account">دخول الحساب</Link></section>
  <section className="guide-feature"><div className="guide-feature-icon"><ShieldCheck size={38}/></div><h3>مدير الموقع</h3><p>المدير حساب واحد خاص بالإدارة، مش بيتنشئ بالتسجيل العام. من <Link href="/admin">لوحة المراجعة</Link> بيراجع الطلبات المرسلة (بما فيها الصور وإحداثيات الموقع)، والموافقة بتنشر النسخة المرسلة في الدليل وعلى الخريطة فورًا، والرفض لازم له سبب. كل قرار بيتسجل في سجل التدقيق.</p><Link className="guide-cta" href="/admin">لوحة المراجعة</Link></section>
 </div>
 <section className="guide-steps-card">
  <h2>كيف بيتنشر مكان؟</h2>
  <ol className="guide-steps">
   <li>صاحب المكان يضيف بياناته وصوره من مساحته.</li>
   <li>يدوس «إرسال للمراجعة».</li>
   <li>المدير يراجع: موافقة فالمكان يظهر في الدليل والخريطة بالصور، أو رفض بسبب واضح يرجع لصاحب المكان.</li>
  </ol>
  <p>مفيش أي مكان بيظهر للعامة قبل المراجعة.</p>
  <Link className="guide-cta" href="/catalog">افتح دليل الأماكن</Link>
 </section>
</div></main></>}
