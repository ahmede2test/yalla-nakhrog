import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import { ArrowLeft, Camera, Clock, Crown, MapPin, Megaphone, MenuSquare, MessageCircle, Phone, Search, Sparkles, Star, Tag } from 'lucide-react';

/*
 * صفحة عرض صاحب المكان — مصممة تتفتح على موبايل المالك وتتعرض على صاحب
 * المكان وجهاً لوجه: المشكلة ← شكل صفحة المكان ← ٣ خطوات ← الباقات.
 * أمانة العرض: الإدراج الأساسي مجاني، النشر بعد مراجعة بشرية، والباقات
 * المدفوعة اختيارية بعد النشر — مفيش أرقام مخترعة ولا وعود نشر فوري.
 */
export const metadata: Metadata = {
 alternates: { canonical: '/owner-pitch' },
 title: 'اعرض مكانك على يلا نخرج | لأصحاب الأماكن في شبين الكوم',
 description: 'شوف مكانك هيظهر إزاي في دليل يلا نخرج: صفحة كاملة بالصور والمنيو والمواعيد والموقع وأزرار الاتصال والواتساب — الإدراج الأساسي مجاني لأصحاب الأماكن في شبين الكوم والمنوفية.',
};

export default function OwnerPitchPage(){
 return <><SiteHeader realCatalog/><main className="info-page op-page">
  <section className="info-hero"><div className="info-wrap info-hero-grid">
   <div>
    <span className="info-kicker"><Megaphone size={16}/> لأصحاب الأماكن في شبين الكوم</span>
    <h1>مكانك يستاهل <em>يتشاف</em></h1>
    <p>كل يوم ناس في شبين بتسأل نفس السؤال: «نخرج فين النهاردة؟» — وبتدور على جوجل وفيسبوك قبل ما تتحرك. إحنا في «يلا نخرج» بنجمع أماكن الخروجات الحقيقية في دليل واحد، ونخلي مكانك يظهر للناس دي بصفحته الكاملة: الصور والمنيو والمواعيد والموقع وأزرار التواصل.</p>
    <div className="info-links">
     <Link className="info-primary" href="/add-place">ضيف مكانك مجانًا <ArrowLeft size={17}/></Link>
     <Link className="info-secondary" href="#packages">شوف الباقات <Crown size={17}/></Link>
    </div>
   </div>
   <div className="op-phone" aria-hidden="true">
    <div className="op-phone-bar"><span>يلا نخرج</span><small>صفحة مكانك</small></div>
    <img src="/images/cafe-2-800.webp" alt=""/>
    <div className="op-phone-body">
     <b>اسم مكانك هنا</b>
     <span className="op-phone-meta"><Star size={14}/> كافيه · شبين الكوم</span>
     <span className="op-phone-meta"><Clock size={14}/> المواعيد · المنيو · العروض</span>
     <span className="op-phone-meta"><MapPin size={14}/> الموقع على الخريطة والاتجاهات</span>
     <div className="op-phone-actions">
      <span><Phone size={15}/> اتصل</span>
      <span><MessageCircle size={15}/> واتساب</span>
     </div>
    </div>
   </div>
  </div></section>

  <section className="info-wrap info-section">
   <div className="info-section-heading">
    <span className="info-kicker">النهاردة الزبون بيلاقيك إزاي؟</span>
    <h2>من غير صفحة واضحة… بتتسرّب لناس تانية</h2>
   </div>
   <div className="adv-grid">
    <article className="adv-card op-card-warn">
     <h3>بوست فيسبوك بيعدّي بسرعة</h3>
     <p>اللي بيدور على خروجة دلوقتي مش هيلاقي بوست قديم وسط عشرات البوستات — أغلب الناس بتدور في جوجل وتسأل صحابها، واللي يظهر قدامهم أول مرة هو اللي بيروحوه.</p>
    </article>
    <article className="adv-card op-card-warn">
     <h3>المنافس اللي ظاهر بياخد الخطوة</h3>
     <p>لما مكانك مش موجود في بحث «مطاعم شبين» أو «كافيهات شبين»، الزبون بيختار اللي لقاه — حتى لو مكانك أحسن وأقرب.</p>
    </article>
    <article className="adv-card op-card-good">
     <h3>مع يلا نخرج: صفحة ثابتة ٢٤/٧</h3>
     <p>صفحة واحدة بمكانك بالصور والمنيو والمواعيد والموقع، موجودة في بحث جوجل طول الوقت — والناس بتلاقيها قبل ما تخرج، وتيجي لحد عندك. <Sparkles size={14}/></p>
    </article>
   </div>
  </section>

  <section className="info-wrap info-section">
   <div className="info-section-heading">
    <span className="info-kicker">صفحة مكانك فيها إيه؟</span>
    <h2>كل اللي الزبون محتاجه… في مكان واحد</h2>
   </div>
   <div className="adv-grid">
    <article className="adv-card">
     <span className="adv-icon"><Camera size={22}/></span>
     <h3>صور حقيقية</h3>
     <p>واجهة مكانك وقعدته وأطباقه — الصورة الحلوة هي اللي بتخلي الزائر يقرر يعمل خروجة عندك.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><MenuSquare size={22}/></span>
     <h3>منيو وعروض</h3>
     <p>المنيو بالأسعار وعروض اليوم والأسبوع — الزبون بيشوف ويطمن قبل ما ييجي.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><Clock size={22}/></span>
     <h3>مواعيد وموقع</h3>
     <p>ساعات العمل والعنوان ونقطة الموقع على الخريطة وأزرار الاتجاهات — مفيش زبون بيضل الطريق.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><Phone size={22}/></span>
     <h3>اتصال وواتساب مباشر</h3>
     <p>زر اتصال ورسالة واتساب برقمك على الصفحة — الحجز والاستفسار بيوصلوك على طول.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><Tag size={22}/></span>
     <h3>عروض الويك إند</h3>
     <p>خميس وجمعة هما ذروة الخروجات — عرضك بيظهر للناس وهما بيخططوا خروجتهم.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><Search size={22}/></span>
     <h3>ظهور في بحث جوجل</h3>
     <p>صفحات الدليل مهيأة للبحث، فصفحة مكانك ممكن تظهر لما حد يدور على «مطاعم شبين الكوم» أو «كافيهات شبين».</p>
    </article>
   </div>
  </section>

  <section className="info-wrap info-section">
   <div className="info-section-heading">
    <span className="info-kicker">ازاي تشتغل؟</span>
    <h2>٣ خطوات… وانت مرتاح</h2>
    <p>من غير أي التزام وبدون أي فلوس في الخطوة الأولى — والصفحة بتتبعتلك تراجعها قبل ما تتنشر.</p>
   </div>
   <div className="adv-steps">
    <div className="adv-step">
     <span>١</span>
     <h3>ابعتلنا صور المكان والمنيو</h3>
     <p>من موبايلك عادي — أو املا نموذج «ضيف مكانك» بالبيانات دي. الإرسال مجانًا ومش بياخد دقايق.</p>
    </div>
    <div className="adv-step">
     <span>٢</span>
     <h3>نجهز صفحتك وتبعتلك تراجعها</h3>
     <p>بنرتب الصور والبيانات والمواعيد والموقع في صفحة كاملة. كل كلمة فيها بتوافق عليها الأول.</p>
    </div>
    <div className="adv-step">
     <span>٣</span>
     <h3>تتنشر… والناس تلاقيك</h3>
     <p>مكانك بيظهر في الدليل وبحث جوجل والاستكشاف — والمدفوع اختياري بعد كده لو حبيت ظهور أكتر.</p>
    </div>
   </div>
  </section>

  <section className="info-wrap info-section" id="packages">
   <div className="info-section-heading">
    <span className="info-kicker"><Crown size={15}/> الباقات</span>
    <h2>ابدأ مجانًا… واترقّى وقت ما تحب</h2>
    <p>كل الباقات بتشمل الإدراج في الدليل وصفحة المكان الكاملة — الفرق في مستوى الظهور. الإدراج الأساسي مش محتاج أي دفع.</p>
   </div>
   <div className="adv-grid">
    <article className="adv-pack">
     <h3>الأساسي</h3>
     <p className="adv-price">مجانية</p>
     <ul>
      <li>إدراج في دليل يلا نخرج وخريطة شبين الكوم</li>
      <li>صفحة مكان بالصور والوصف والمواعيد</li>
      <li>أزرار اتصال وواتساب واتجاهات ورسائل زوار</li>
     </ul>
     <Link className="info-secondary adv-cta" href="/add-place">أضف مكانك الآن</Link>
    </article>
    <article className="adv-pack is-featured">
     <span className="adv-badge">الأكثر طلبًا</span>
     <h3>المميّز</h3>
     <p className="adv-price">٤٩٩ ج <small>/ شهريًا</small></p>
     <ul>
      <li>كل مزايا الباقة الأساسية</li>
      <li>ظهور مميّز في واجهة الصفحة الرئيسية</li>
      <li>أولوية في نتائج البحث والتصنيفات</li>
      <li>شارة «مكان مميّز» على كارت مكانك</li>
     </ul>
     <Link className="info-primary adv-cta" href="/contact">فعّل الباقة المميّزة</Link>
    </article>
    <article className="adv-pack">
     <h3>شريك النجاح</h3>
     <p className="adv-price">١٤٩٩ ج <small>/ شهريًا</small></p>
     <ul>
      <li>كل مزايا الباقة المميّزة</li>
      <li>مكان ثابت في أقسام الواجهة المميّزة</li>
      <li>بانر إعلاني داخل الدليل لأقرب خروجات</li>
      <li>أولوية عرض العروض والمناسبات الخاصة</li>
     </ul>
     <Link className="info-secondary adv-cta" href="/contact">كلّمنا عن باقة شريك النجاح</Link>
    </article>
   </div>
   <p className="adv-note">الأسعار بتتظبط حسب حجم النشاط وموقعه ومدة التعاقد — التفعيل بيتم بالتواصل مع الإدارة من <Link href="/contact">صفحة اتصل بنا</Link>، من غير دفع أونلاين لسه. الإدراج الأساسي مجاني ومش بيحتاج أي تعاقد.</p>
  </section>

  <section className="info-wrap info-section">
   <div className="op-final">
    <h2>جاهز نخلي مكانك يتشاف؟</h2>
    <p>ابعتلنا صور المكان والمنيو والمواعيد، وهنبعتلك صفحة مكانك تراجعها قبل ما تتنشر — الإدراج الأساسي مجاني تمامًا، ومفيش أي التزام.</p>
    <div className="info-links op-final-links">
     <Link className="info-primary" href="/add-place">ضيف مكانك مجانًا <ArrowLeft size={17}/></Link>
     <Link className="info-secondary" href="/contact">كلّمنا الأول</Link>
    </div>
   </div>
  </section>
 </main></>;
}
