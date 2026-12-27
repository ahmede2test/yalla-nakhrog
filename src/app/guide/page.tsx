import type { Metadata } from 'next';
import Link from 'next/link';
import {Signal,Wifi,BatteryFull,Mail,UserPlus,Star,Smartphone,Download,Share2,Share,Plus,LockKeyhole,Navigation,MoreVertical,Camera,Check,ChevronDown,ClipboardCheck,KeyRound,MapPin,Search,ShieldCheck,Store} from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';

function Faq({q,open=false,children}:{q:string;open?:boolean;children:React.ReactNode}){
 return <details className="faq-item" open={open}><summary>{q}<ChevronDown size={19}/></summary><p>{children}</p></details>;
}
function Checks({items}:{items:string[]}){
 return <ul className="yg-checks">{items.map(item=><li key={item}><Check size={17}/><span>{item}</span></li>)}</ul>;
}

export const metadata: Metadata = { title: 'دليل الاستخدام | يلا نخرج', description: 'إزاي تستخدم يلا نخرج خطوة بخطوة: البحث عن مكان، الخريطة، حفظ المفضلة، إضافة مكانك للمراجعة، وتثبيت التطبيق على موبايلك.', alternates: { canonical: '/guide' } };
export default function GuidePage(){return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap guide-wrap">
 <section className="yg-hero">
  <span className="yg-kicker"><ClipboardCheck size={15}/> دليل الاستخدام — شبين الكوم</span>
  <h1>كل يوزر ليه <em>شغله.</em></h1>
  <p>يلا نخرج دليل خروجات شبين الكوم والمنوفية. الأماكن بتظهر في الدليل وعلى الخريطة بعد ما صاحب المكان يبعتها ومدير الموقع يوافق عليها — بالصور والإحداثيات اللي صاحب المكان حدّدها بنفسه.</p>
  <div className="yg-hero-actions">
   <Link className="yg-btn-primary" href="/explore">استكشف الأماكن الآن </Link>
   <Link className="yg-btn-ghost" href="/add-place">أضف مكانك</Link>
  </div>
  <div className="yg-hero-points">
   <span><Search size={16}/> من غير حساب تقدر تتفرج وتبحث</span>
   <span><Camera size={16}/> صور المكان بتظهر بعد الموافقة</span>
   <span><MapPin size={16}/> موقع محدد على خريطة شبين الكوم</span>
  </div>
 </section>

 <section className="yg-chapter" aria-labelledby="yg-user-title">
  <div className="yg-chapter-head"><h2 id="yg-user-title">دليل المستخدم</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">جاي تتفرج وتكتشف أماكن شبين الكوم؟ كل اللي تحتاجه من غير ما تعمل أي حساب.</p>
  <div className="yg-cards">
   <section className="guide-feature yg-card">
    <div className="yg-icon-tile"><Search size={30}/></div>
    <h3>زائر بدون حساب</h3>
    <p>يقدر يتفرج على الدليل والخريطة، ويشوف تفاصيل أي مكان منشور كاملة قبل ما يروح. الحساب مش شرط أبدًا للتصفح.</p>
    <Checks items={[
     'يبحث بالاسم أو التصنيف (مطعم، كافيه، ترفيه) ويتصفح الخريطة',
     'يشوف العنوان والهاتف والمواعيد والوصف وصور المكان وموقعه على الخريطة',
     'يحفظ أماكن في «المحفوظات» على جهازه الحالي — من غير حساب، وبتختفي لو مسح بيانات المتصفح أو فتح من جهاز تاني',
    ]}/>
    <Link className="yg-card-link" href="/explore">استكشف الأماكن الآن </Link>
   </section>
   <section className="guide-feature yg-card">
    <div className="yg-icon-tile is-ink"><MapPin size={30}/></div>
    <h3>الخريطة والدليل</h3>
    <p>كل مكان منشور له صفحته في الدليل وعلامته على الخريطة. العلامة الدائرية فيها صورة المكان نفسه، والتجميع بيظهر لما الأماكن تقرب من بعض.</p>
    <Checks items={[
     'علامة بصورة المكان لما يكون له صورة منشورة، وعلامة عادية لما لم تُضف صورة',
     'البحث أثناء تحريك الخريطة بيضيّق القائمة على المنطقة اللي بتشوفها',
     'من نافذة أي مكان اختار «احسب الطريق من موقعي» وهيترسم خط مشي بالدقايق والمسافة — ومسار بديل تقدر تبدّل بينهم',
     'مفيش أي مكان بيظهر قبل ما يمر بالمراجعة ويتوافق عليه',
    ]}/>
    <Link className="yg-card-link" href="/explore">افتح دليل الأماكن </Link>
   </section>
  </div>
 </section>

 <section id="install-app" className="yg-chapter" aria-labelledby="yg-install-title">
  <div className="yg-chapter-head"><h2 id="yg-install-title">ثبّت التطبيق على موبايلك</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">يلا نخرج بيشتغل كتطبيق من غير تحميل من متجر: ثبّته مرة واحدة من المتصفح وهيفتح كامل الشاشة من أيقونة على شاشتك — وبيتحدّث لوحده مع كل جديد.</p>
  <div className="gp-grid">
   <article className="gp-card">
    <h3><Smartphone size={19}/> أندرويد — كروم</h3>
    <div className="gp-phone" aria-hidden="true">
     <div className="gp-notch"/><div className="gp-statusbar"><span>٩:٤١</span><span className="gp-sicons"><Signal size={10}/><Wifi size={10}/><BatteryFull size={13}/></span></div>
     <div className="gp-screen">
      <div className="gp-url">yalla-nakhrog.vercel.app</div>
      <div className="gp-hero">يلا نخرج</div>
      <div className="gp-lines"><i/><i/><i className="short"/></div>
      <div className="gp-menu">
       <span><Share2 size={13}/> مشاركة</span>
       <span className="is-hi"><Download size={13}/> تثبيت التطبيق</span>
       <span><MoreVertical size={13}/> أدوات المتصفح</span>
      </div>
     </div>
    </div>
    <ol className="gp-steps">
     <li>افتح الموقع في <strong>كروم</strong> (أو أي متصفح حديث).</li>
     <li>دوس <strong>⋮</strong> فوق على الشمال واختار <strong>«تثبيت التطبيق»</strong> (أو استنى الشريط اللي بيظهر تحت صفحة الموقع ووافق عليه).</li>
     <li>دوس <strong>«تثبيت»</strong> — أيقونة يلا نخرج هتظهر على شاشتك وتفتح كتطبيق كامل من غير شريط متصفح.</li>
    </ol>
   </article>
   <article className="gp-card">
    <h3><Smartphone size={19}/> آيفون — سفاري</h3>
    <div className="gp-phone island" aria-hidden="true">
     <div className="gp-notch"/><div className="gp-statusbar"><span>٩:٤١</span><span className="gp-sicons"><Signal size={10}/><Wifi size={10}/><BatteryFull size={13}/></span></div>
     <div className="gp-screen">
      <div className="gp-url">yalla-nakhrog.vercel.app</div>
      <div className="gp-hero">يلا نخرج</div>
      <div className="gp-lines"><i/><i className="short"/><i/></div>
      <div className="gp-bar"><Share size={16}/><span>سفاري</span><MoreVertical size={14}/></div>
      <div className="gp-menu">
       <span>إضافة إلى المفضلة</span>
       <span className="is-hi"><Plus size={13}/> إضافة إلى الشاشة الرئيسية</span>
      </div>
     </div>
    </div>
    <ol className="gp-steps">
     <li>افتح الموقع في <strong>سفاري</strong> — لازم سفاري، آيفون ما بيثبّتش التطبيقات من كروم.</li>
     <li>دوس زرار <strong>المشاركة</strong> اللي تحت في سفاري.</li>
     <li>اختار <strong>«إضافة إلى الشاشة الرئيسية»</strong> وبعدين <strong>«إضافة»</strong> — الأيقونة هتظهر على شاشتك على طول.</li>
    </ol>
   </article>
  </div>
  <p className="gp-note">التطبيق هو نفس الموقع بالظبط — الأماكن المحفوظة والحساب زي ما هما على جهازك، وأي تحديث في الموقع بيوصلك من غير ما تحمّل حاجة تاني.</p>
  <div className="yg-badges"><img src="/brand/app-badges.png" width={1520} height={330} alt="شعارا تنزيل يلا نخرج من متجر آبل على آيفون ومن جوجل بلاي على أندرويد"/></div>
 </section>

 <section id="store-launch" className="yg-chapter" aria-labelledby="yg-store-title">
  <div className="yg-chapter-head"><h2 id="yg-store-title">من الموقع للتطبيق على المتجر — إيه المطلوب؟</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">الموقع والتطبيق شغالين دلوقتي بالكامل. دي الخطوات الباقية بس عشان التطبيق ينزل على Google Play وApp Store بشكل رسمي — وكل خطوة فيهم مرة واحدة بس.</p>
  <div className="gp-grid">
   <article className="gp-card">
    <h3>١) حماية إنشاء الحساب (الكابتشا)</h3>
    <ol className="gp-steps">
     <li>يعني إيه؟ اختبار صغير («أنا مش روبوت») بيظهر عند إنشاء حساب جديد، عشان البرامج المؤتمتة متعملش حسابات مزيفة وسبام.</li>
     <li>الكود جاهز عندنا من الأول. الناقص بس مفتاح مجاني من موقع Cloudflare (اسمه Turnstile) بنحطه في إعدادات الموقع، ونفعّل نفس المفتاح من لوحة Supabase.</li>
     <li>لحد ما المفتاح يتحط، إنشاء الحسابات شغال عادي — من غير الاختبار ده بس.</li>
    </ol>
   </article>
   <article className="gp-card">
    <h3>٢) ختم التطبيق للتوقيع (الكيستور)</h3>
    <ol className="gp-steps">
     <li>يعني إيه؟ كل تطبيق على المتجر لازم «ختم» رقمي خاص بصاحبه يثبت إن النسخة دي منه. الختم ده ملف واحد بنعمله مرة واحدة ونحتفظ بيه.</li>
     <li>النسخ اللي بنطلعها حاليًا صالحة للتثبيت والتجربة على الموبايل، بس Google Play بيرفض أي نسخة من غير ختم.</li>
     <li>بنحط الختم بصيغة مشفرة في أسرار GitHub مرة واحدة، وبعدها كل النسخ الجاية بتتختم لوحدها تلقائيًا. خطوة الآيفون الأخيرة بس بتحتاج جهاز Mac.</li>
    </ol>
   </article>
   <article className="gp-card">
    <h3>٣) صور المتجر وقياس الأداء</h3>
    <ol className="gp-steps">
     <li>يعني إيه؟ صفحة التطبيق على المتجر بتحتاج صور من جوه التطبيق عشان الناس تشوف شكله قبل ما تحمّله.</li>
     <li>بنصوّر الشاشات الرئيسية من الموبايل (الرئيسية وصفحة مكان والخريطة) وبنرفعها في صفحة التطبيق على المتجر.</li>
     <li>وLighthouse أداة جوّه متصفح كروم بتقيس سرعة الموقع وجودة الـSEO وتديك درجات — تشغيلها دقيقة واحدة من تبويب DevTools، ومفيدة تعرف بيها حالة موقعك.</li>
    </ol>
   </article>
  </div>
 </section>

 <section id="owner-guide" className="yg-chapter" aria-labelledby="yg-owner-title">
  <div className="yg-chapter-head"><h2 id="yg-owner-title">دليل صاحب المكان خطوة بخطوة</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">من أول ما تضيف مكانك لحد ما تتبع أداءه — كل اللي تقدر تعمله من مساحة صاحب المكان، والإدراج الأساسي مجاني بالكامل.</p>
  <div className="gp-grid">
   <article className="gp-card">
    <h3>أضف مكانك وانشره</h3>
    <ol className="gp-steps">
     <li>اعمل حسابك من صفحة الحساب — كل حساب جديد بيبقى صاحب مكان تلقائيًا.</li>
     <li>من «مساحة صاحب المكان» املى الاسم والنوع والعنوان والمواعيد والنبذة، وحدد موقعك على الخريطة بالإحداثيات.</li>
     <li>ارفع صور مكانك، وملف المنيو كاملًا (PDF أو صورة) من «ملفات المكان» — أو اكتب الأصناف يدويًا، الاتنين شغالين.</li>
     <li>عايز فيديو؟ الصق لينك يوتيوب أو فيميو أو ملف فيديو مباشر، أو ارفع ملف فيديو بنفسك — الزائر هيشوفه جوه صفحة مكانك.</li>
     <li>احفظ المسودة وابعتها للمراجعة. المكان بيظهر للعامة بعد موافقة المراجع بس.</li>
    </ol>
   </article>
   <article className="gp-card">
    <h3>تابع مكانك وطوّره</h3>
    <ol className="gp-steps">
     <li>«تنبيهاتك»: رسائل الزوار الجديدة وقرارات المراجعة بتظهر هنا أول بأول — وردّ على الزوار من نفس المساحة.</li>
     <li>«أداء أماكنك»: مشاهدات صفحتك وضغطات الاتصال والاتجاهات ورسائل الزوار لآخر ٣٠ يوم.</li>
     <li>مكانك منشور من عندنا ومش مربوط بحسابك؟ افتح صفحته ودوس «أنت صاحب المكان ده؟» واطلب الملكية برقم موبايلك.</li>
     <li>عايز ظهور أكتر؟ شوف «الخدمات الإعلانية» وباقات الظهور المميّز بأسعار بسيطة تبدأ من ٤٩٩ جنيه شهريًا.</li>
    </ol>
   </article>
  </div>
  <p className="gp-note">كزوّار كمان: في «استكشف الأماكن» تقدر تفعّل فلتر «مفتوح الآن فقط» وتظبط الترتيب على «الأقرب إليّ» عشان تلاقي خروجة شغّالة قريبة منك على طول.</p>
 </section>

 <section className="yg-chapter" aria-labelledby="yg-account-title">
  <div className="yg-chapter-head"><h2 id="yg-account-title">الحساب والدخول</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">مفيش حاجة اسمها «لازم تسجل دخول عشان تتفرج» — الحساب لأصحاب الأماكن بس، والجلسة بتفضل معاك مدة طويلة من غير ما تدخل كل مرة.</p>
  <div className="yg-cards">
   <section className="guide-feature yg-card">
    <div className="yg-icon-tile is-ink"><LockKeyhole size={30}/></div>
    <h3>إمتى تحتاج حساب؟</h3>
    <p>التصفح والبحث وحفظ الأماكن على جهازك شغالين من غير أي حساب. الحساب لازم بس لو عايز تضيف مكانك أو تبعت رسالة لصاحب مكان.</p>
    <Checks items={[
     'أي إيميل بيسجل بيبقى «صاحب مكان» فورًا — من غير موافقة حد',
     'الدخول الأساسي بكلمة السر — وكود التحقق بيظهر بس للحسابات المفعّلة فيه التحقق بخطوتين (شرحناه بالصور تحت)',
     'نسيت كلمة السر؟ من «نسيت كلمة السر» في صفحة الحساب هتوصلك رسالة إعادة تعيين',
    ]}/>
    <Link className="yg-card-link" href="/account">افتح صفحة الحساب </Link>
   </section>
   <section className="guide-feature yg-card">
    <div className="yg-icon-tile is-green"><ShieldCheck size={30}/></div>
    <h3>هفضل مسجل دخول؟</h3>
    <p>أيوه — الجلسة بتفضل محفوظة على جهازك مدة طويلة (قرابة سنة)، فمش هتدخل كل مرة تفتح المتصفح زي قبل كده.</p>
    <Checks items={[
     'لو بتستخدم جهاز مشترك، سجّل الخروج من «حسابي» لما تخلص',
     'تقدر تغير كلمة السر في أي وقت من صفحة الحساب',
     '«المحفوظات» من غير حساب منفصلة عن الحساب وبتفضل على الجهاز ده بس',
    ]}/>
   </section>
  </div>
 </section>

 <section className="yg-chapter" aria-labelledby="yg-register-title">
  <div className="yg-chapter-head"><h2 id="yg-register-title">التسجيل والتحقق خطوة بخطوة</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">كل اللي هيعدّي عليك من أول فتح الحساب لحد ما تدخل — مصوّر خطوة بخطوة من غير تخمين.</p>
  <div className="gp-grid">
   <article className="gp-card">
    <h3><UserPlus size={19}/> إنشاء الحساب</h3>
    <div className="gp-phone" aria-hidden="true">
     <div className="gp-notch"/><div className="gp-statusbar"><span>٩:٤١</span><span className="gp-sicons"><Signal size={10}/><Wifi size={10}/><BatteryFull size={13}/></span></div>
     <div className="gp-screen">
      <div className="gp-url">yalla-nakhrog.vercel.app/account</div>
      <div className="gp-hero">حساب يلا نخرج</div>
      <div className="gp-field"><label>البريد الإلكتروني</label><div className="gp-input" dir="ltr"><span>name@example.com</span><Mail size={11}/></div></div>
      <div className="gp-field"><label>كلمة السر</label><div className="gp-input"><span className="dots">••••••••</span><LockKeyhole size={11}/></div></div>
      <div className="gp-field"><label>تأكيد كلمة السر</label><div className="gp-input"><span className="dots">••••••••</span><LockKeyhole size={11}/></div></div>
      <div className="gp-hint">كلمة السر ١٢ حرفًا على الأقل</div>
      <div className="gp-submit">إنشاء حساب</div>
     </div>
    </div>
    <ol className="gp-steps">
     <li>افتح <strong>صفحة الحساب</strong> واختار تبويب <strong>«حساب جديد»</strong>.</li>
     <li>اكتب <strong>بريدك الإلكتروني</strong> وكلمة سر من <strong>١٢ حرفًا على الأقل</strong>، واكتبها مرة تانية في خانة «تأكيد كلمة السر».</li>
     <li>لو ظهرت خانة <strong>«أنا مش روبوت»</strong> كمّلها، وبعدين دوس <strong>«إنشاء حساب»</strong>.</li>
     <li>هتلاقي نفسك <strong>دخلت على طول</strong> من غير رسالة تأكيد بريد — حسابك بيبقى «صاحب مكان» جاهز تضيف منه أماكنك من «مساحة صاحب المكان».</li>
    </ol>
   </article>
   <article className="gp-card">
    <h3><ShieldCheck size={19}/> كود التحقق بخطوتين</h3>
    <div className="gp-phone" aria-hidden="true">
     <div className="gp-notch"/><div className="gp-statusbar"><span>٩:٤١</span><span className="gp-sicons"><Signal size={10}/><Wifi size={10}/><BatteryFull size={13}/></span></div>
     <div className="gp-screen">
      <div className="gp-url">yalla-nakhrog.vercel.app/account</div>
      <div className="gp-hero">التحقق بخطوتين</div>
      <div className="gp-lines"><i/><i className="short"/><i/></div>
      <label style={{fontSize:9.5,fontWeight:800,color:'#7a6a61',textAlign:'center'}}>كود المصادقة</label>
      <div className="gp-code-row">
       <span className="gp-code-box is-on">1</span><span className="gp-code-box is-on">2</span><span className="gp-code-box is-on">3</span><span className="gp-code-box"/><span className="gp-code-box"/><span className="gp-code-box"/>
      </div>
      <div className="gp-submit">تأكيد الدخول</div>
     </div>
    </div>
    <ol className="gp-steps">
     <li>الشاشة دي بتظهر <strong>بس</strong> للحسابات المفعّل عليها التحقق بخطوتين — أي حساب تاني بيدخل بكلمة السر على طول من غير الكود ده.</li>
     <li>افتح <strong>تطبيق المصادقة</strong> على موبايلك وخد الكود الحالي من ٦ أرقام — الكود بيتغيّر كل ٣٠ ثانية.</li>
     <li>اكتب الكود هنا ودوس <strong>«تأكيد الدخول»</strong> على طول من غير تأخير عشان الكود ما يتبدلش منك.</li>
    </ol>
   </article>
  </div>
  <article className="gp-card" style={{marginTop:22}}>
   <div className="gp-wide">
    <div className="gp-phone" aria-hidden="true">
     <div className="gp-notch"/><div className="gp-statusbar"><span>٩:٤١</span><span className="gp-sicons"><Signal size={10}/><Wifi size={10}/><BatteryFull size={13}/></span></div>
     <div className="gp-screen">
      <div className="gp-url">play.google.com/store</div>
      <div className="gp-store">
       <div className="gp-store-ico"><LockKeyhole size={26}/></div>
       <div className="gp-store-name">Microsoft Authenticator</div>
       <div className="gp-store-sub" dir="ltr">Microsoft Corporation · مجاني</div>
       <span className="gp-stars"><Star size={12}/><Star size={12}/><Star size={12}/><Star size={12}/><Star size={12}/></span>
       <span className="gp-store-btn">تثبيت</span>
       <span className="gp-store-btns"><span className="gp-store-alt">Google Play</span><span className="gp-store-alt">App Store</span></span>
      </div>
     </div>
    </div>
    <div>
     <h3><Smartphone size={19}/> تنزيل تطبيق المصادقة وتشغيله</h3>
     <ol className="gp-steps">
      <li>من <strong>Google Play</strong> (أندرويد) أو <strong>App Store</strong> (آيفون) ابحث عن <strong>Microsoft Authenticator</strong> وثبّته — ده التطبيق الرسمي المجاني من مايكروسوفت، وتطبيق Google Authenticator بيشتغل بنفس الفكرة.</li>
      <li>افتح التطبيق ودوس <strong>إضافة حساب (+)</strong>، ووجّه كاميرا موبايلك على <strong>رمز QR</strong> اللي هيظهر لك وقت تفعيل التحقق بخطوتين على حسابك.</li>
      <li>من ساعتها في كل دخول هتلاقي <strong>كود جديد جاهز</strong> في التطبيق تكتبه عندنا وتكمّل دخولك.</li>
     </ol>
    </div>
   </div>
  </article>
  <p className="gp-note">تنبيه مهم: إنشاء حساب يلا نخرج نفسه بيتم بالإيميل وكلمة السر بس ومش محتاج أي تطبيق — تطبيق المصادقة ليه لازمة بس لو حسابك مفعّل فيه التحقق بخطوتين وظهرت لك شاشة الكود. لو الشاشة دي ما ظهرتش، نزّله مش هيفرق معاك في حاجة.</p>
 </section>

 <section className="yg-chapter" aria-labelledby="yg-owner-title">
  <div className="yg-chapter-head"><h2 id="yg-owner-title">دليل أصحاب الأماكن</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">عندك مكان وعايز تعرفه لأهل شبين الكوم؟ دي خطواتك من أول التسجيل لحد النشر.</p>
  <div className="yg-cards">
   <section className="guide-feature yg-card">
    <div className="yg-icon-tile is-green"><Store size={30}/></div>
    <h3>صاحب مكان</h3>
    <p>أي حد يسجل من <Link href="/account">صفحة الحساب</Link> بيبقى «صاحب مكان» فورًا — مش مدير. من <Link href="/owner">مساحته</Link> يقدر يدير أماكنه ويتابع طلباته، والنشر مش بيتم إلا بعد موافقة المدير.</p>
    <Checks items={[
     'يضيف أماكنه بالبيانات والإحداثيات وحتى ٤ صور، ويعدّل أو يحذف مسوداته في أي وقت',
     'يستورد كذا مكان مرة واحدة من ملف CSV',
     'يرسل كل مكان للمراجعة ويتابع حالته، والرفض بيوصله بسبب مكتوب يقدر يعدّل على أساسه',
    ]}/>
    <Link className="yg-card-link" href="/add-place">أضف مكانك الآن </Link>
   </section>
   <section className="guide-feature yg-card">
    <div className="yg-icon-tile is-ochre"><KeyRound size={30}/></div>
    <h3>عميل مشترك بحساب يدوي</h3>
    <p>لو الإدارة عملت لك حساب يدوي بكلمة سر مؤقتة، حسابك بيكون مقفول أول مرة لحد ما تأمّنه بنفسك.</p>
    <Checks items={[
     'لازم تغيّر كلمة السر من داخل حسابك عند أول دخول',
     'وبعدين تسجل دخول تاني بالكلمة الجديدة — والحساب بيفتح تلقائيًا',
     'بعد كده بتشتغل زي صاحب المكان بالظبط: تضيف وتبعت وتتابع طلباتك',
    ]}/>
    <Link className="yg-card-link" href="/account">دخول الحساب </Link>
   </section>
  </div>
  <div className="yg-steps-band">
   <h3>كيف بيتنشر مكان؟</h3>
   <ol className="yg-steps">
    <li className="yg-step"><span className="yg-step-num">١</span><p><strong>صاحب المكان يضيف بياناته وصوره</strong> من مساحته — البيانات الأساسية، والإحداثيات اختياريًا من العنوان، وحتى ٤ صور.</p></li>
    <li className="yg-step"><span className="yg-step-num">٢</span><p><strong>يدوس «إرسال للمراجعة».</strong> النسخة المرسلة بتتجمّد زي ما هي: لو عدّل مسودته بعد الإرسال، الطلب اللي عند المراجع مش بيتغير.</p></li>
    <li className="yg-step"><span className="yg-step-num">٣</span><p><strong>المدير يراجع:</strong> موافقة فالمكان يظهر في الدليل والخريطة بالصور والإحداثيات، أو رفض بسبب واضح يرجع لصاحب المكان.</p></li>
   </ol>
   <Link className="yg-card-link" href="/explore">افتح دليل الأماكن </Link>
  </div>
 </section>

 <section className="yg-admin-banner">
  <div className="yg-icon-tile"><ShieldCheck size={30}/></div>
  <div>
   <h2>مدير الموقع</h2>
   <p>المدير حساب واحد خاص بالإدارة، مش بيتنشئ بالتسجيل العام. من <Link href="/admin">لوحة المراجعة</Link> بيراجع الطلبات المرسلة (بما فيها الصور وإحداثيات الموقع)، والموافقة بتنشر النسخة المرسلة في الدليل وعلى الخريطة فورًا، والرفض لازم له سبب. كل قرار بيتسجل في سجل التدقيق.</p>
  </div>
  <Link className="yg-btn-primary" href="/admin">لوحة المراجعة </Link>
 </section>

 <section className="yg-faq" aria-labelledby="yg-faq-title">
  <div className="yg-chapter-head"><h2 id="yg-faq-title">الأسئلة الشائعة</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">أكتر الأسئلة اللي بتوصلنا عن التسجيل ونشر الأماكن، وإجاباتها في مكان واحد.</p>
  <div className="yg-faq-grid">
   <Faq q="لازم أعمل حساب عشان أتفرج على الدليل والخريطة؟" open>لا. التفرج والبحث وحفظ الأماكن على جهازك شغالين من غير حساب. الحساب لازم بس لو عايز تضيف مكانك أو تبعته للمراجعة.</Faq>
   <Faq q="إزاي أضيف مكاني؟">سجّل من <Link href="/account">صفحة الحساب</Link> — أي إيميل بيسجل بيبقى «صاحب مكان» فورًا. من <Link href="/owner">مساحة صاحب المكان</Link> املأ بيانات مكانك (الاسم، النوع، العنوان، الهاتف، المواعيد، النبذة، وإحداثيات الموقع اختياريًا من العنوان) وارفع حتى ٤ صور، وبعدين دوس «إرسال للمراجعة». تقدر كمان تستورد كذا مكان مرة واحدة من ملف CSV.</Faq>
   <Faq q="إمتى يظهر مكاني في الدليل وعلى الخريطة؟">بعد ما المدير يراجع طلبك ويوافق عليه. الموافقة بتنشر النسخة المرسلة كاملة — البيانات والصور والإحداثيات — في الدليل وعلى الخريطة. والرفض بيوصلك بسبب مكتوب تقدر تعدّل على أساسه وتبعت تاني.</Faq>
   <Faq q="صور مكاني هتظهر للعامة؟">الصور بتوصل المراجع مع الطلب الأول، وبعد الموافقة بتظهر مع المكان في الدليل وعلى الخريطة. النسخة المرسلة ثابتة: لو عدّلت مسودتك بعد الإرسال، الطلب اللي عند المراجع مش بيتغير.</Faq>
   <Faq q="عملولي حساب يدوي بكلمة سر مؤقتة، أعمل إيه؟">عند أول دخول حسابك بيكون مقفول: غيّر كلمة السر من داخل حسابك وسجّل دخول تاني بالكلمة الجديدة. بعد كده بتشتغل زي أي صاحب مكان بالظبط.</Faq>
  <Faq q="إزاي أثبّت يلا نخرج على موبايلي كتطبيق؟">
   على أندرويد: افتح الموقع في كروم، ودوس <strong>⋮</strong> فوق واختار «تثبيت التطبيق». على آيفون: افتح الموقع في سفاري، ودوس زرار المشاركة اللي تحت، واختار «إضافة إلى الشاشة الرئيسية». الشرح المصوّر خطوة بخطوة في قسم «ثبّت التطبيق على موبايلك» فوق.
  </Faq>
  <Faq q="هفضل مسجل دخول ولا هدخل كل مرة؟">
   هتفضل مسجل دخول — الجلسة محفوظة على جهازك مدة طويلة، فمش هتحتاج تدخل كلمة السر كل مرة تفتح المتصفح. لو الجهاز مشترك سجّل الخروج من صفحة الحساب بعد ما تخلص.
  </Faq>
  <Faq q="هل في تحقق بخطوتين (كود موبايل)؟">
   إنشاء الحساب والدخول الأساسي بكلمة السر بس ومش محتاج أي تطبيق. شاشة كود التحقق المكوّن من ٦ أرقام بتظهر بس للحسابات المفعّل عليها التحقق بخطوتين — وساعتها هتحتاج تطبيق مصادقة زي Microsoft Authenticator تنزّله من المتجر وتاخد منه الكود الحالي. الشرح المصوّر كامل في قسم «التسجيل والتحقق خطوة بخطوة» فوق.
  </Faq>
  <Faq q="كلمة السر لازم تكون كام حرف؟">
   ١٢ حرفًا على الأقل، واكتبها مرتين (كلمة السر وتأكيد كلمة السر) من غير غلطة. واختار كلمة مختلفة عن باقي حساباتك ومش مستخدمة في مكان تاني.
  </Faq>
  <Faq q="إزاي أحسب الطريق لمكان؟">
   من الدليل أو الخريطة افتح نافذة المكان ودوس «احسب الطريق من موقعي» — الموقع هيطلب إذن موقعك مرة واحدة، وبعدين هيترسم خط مشي بالدقايق والمسافة مع مسار بديل تقدر تبدّل بينهم. أو دوس «الاتجاهات» في صفحة المكان لفتح خرائط جوجل.
  </Faq>
  </div>
 </section>
</div></main></>}
