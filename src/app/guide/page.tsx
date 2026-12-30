import type { Metadata } from 'next';
import Link from 'next/link';
import {Signal,Wifi,BatteryFull,Mail,UserPlus,Star,Smartphone,Download,Share2,Share,Plus,LockKeyhole,MoreVertical,Camera,Check,ChevronDown,ClipboardCheck,KeyRound,MapPin,Search,ShieldCheck,Store,Megaphone,Crown,Sparkles} from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';
import {faqLd,ldJson} from '@/lib/seo';

function Faq({q,open=false,children}:{q:string;open?:boolean;children:React.ReactNode}){
 return <details className="faq-item" open={open}><summary>{q}<ChevronDown size={19}/></summary><p>{children}</p></details>;
}
function Checks({items}:{items:string[]}){
 return <ul className="yg-checks">{items.map(item=><li key={item}><Check size={17}/><span>{item}</span></li>)}</ul>;
}

export const metadata: Metadata = { title: 'دليل الاستخدام | يلا نخرج', description: 'إزاي تستخدم يلا نخرج خطوة بخطوة حسب انت مين: الزائر بيتصفح ويلاقي خروجة، والحساب والتسجيل، وصاحب المكان بينشر ويتابع، وخدمة الإعلان والباقات، وتثبيت التطبيق على موبايلك.', alternates: { canonical: '/guide' } };
export default function GuidePage(){return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap guide-wrap">


 <section className="yg-hero">
  <span className="yg-kicker"><ClipboardCheck size={15}/> دليل الاستخدام — شبين الكوم</span>
  <h1>إزاي تستخدم يلا نخرج؟ <em>اختار رحلتك.</em></h1>
  <p>يلا نخرج دليل خروجات شبين الكوم والمنوفية، وكل واحد ليه مكانه هنا: زائر بيدوّر على خروجة، وصاحب حساب، وصاحب مكان عايز يتنشر ويتشاف، وصاحب مكان عايز إعلان يوصل مكانه لناس أكتر. اختار اللي يناسبك من تحت وهنمشي معاك خطوة خطوة.</p>
  <div className="yg-hero-actions">
   <Link className="yg-btn-primary" href="/explore">استكشف الأماكن الآن </Link>
   <Link className="yg-btn-ghost" href="/add-place">أضف مكانك</Link>
  </div>
  <div className="yg-hero-actions" style={{marginTop:14}}>
   <a className="yg-btn-ghost" href="#yg-user-title">أنا زائر</a>
   <a className="yg-btn-ghost" href="#yg-account-title">عندي حساب / لسه هسجل</a>
   <a className="yg-btn-ghost" href="#owner-guide">عندي مكان</a>
   <a className="yg-btn-ghost" href="#advertise-guide">عايز إعلان لمكاني</a>
   <a className="yg-btn-ghost" href="#yg-admin-title">أنا المدير</a>
  </div>
  <div className="yg-hero-points">
   <span><Search size={16}/> من غير حساب تقدر تتفرج وتبحث</span>
   <span><Camera size={16}/> صور المكان بتظهر بعد الموافقة</span>
   <span><MapPin size={16}/> موقع محدد على خريطة شبين الكوم</span>
  </div>
 </section>
<section className="gi-newspaper">
<span className="gi-kicker"><Sparkles size={15}/> تحديثات</span>
<h2 className="gi-title">الجديد في يلا نخرج</h2><p className="gi-sub">الحاجات اللي اتضافت آخر فترة — باختصار وبالعامية.</p>
<div className="gi-card">
 <ul className="yg-checks">
  <li><Check size={17}/><span><b>منيو بأصناف وأسعار</b> — اختيار وطلب بحساب الإجمالي، أو منيو بصورة/PDF برفعة واحدة.</span></li>
  <li><Check size={17}/><span><b>صور الأصناف</b> — صورة لكل صنف من مساحة صاحب المكان، وتظهر للزائر في الطلب.</span></li>
  <li><Check size={17}/><span><b>طلبات وحجوزات بكود</b> — الطلب بيتسجل بكود زي YN-XXXX، وصاحب المكان يرد على واتساب الزائر.</span></li>
  <li><Check size={17}/><span><b>شارة «موثّق»</b> — بتظهر لما ملكية المكان تتأكد، وشارة «موثّق» إشارة ثقة للزائر.</span></li>
  <li><Check size={17}/><span><b>الباقات</b> — الإدراج مجاني بالكامل، والباقات المميزة للظهور الأول. <a href="/packages">شوف الباقات</a>.</span></li>
  <li><Check size={17}/><span><b>أوفلاين</b> — التطبيق بيفتح على آخر نسخة محفوظة ويقولك بوضوح «مفيش نت».</span></li>
 </ul>
</div>
</section>


 <section className="yg-chapter" aria-labelledby="yg-user-title">
  <div className="yg-chapter-head"><h2 id="yg-user-title">دليل المستخدم — أنت زائر؟</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">شوفت الموقع وعايز تلاقي خروجة حلوة؟ كل اللي تحت ده ليك — من غير ما تعمل أي حساب. ادخل، دوّر، شوف الصور والمواعيد، واحفظ اللي يعجبك على موبايلك.</p>
  <div className="yg-cards">
   <section className="guide-feature yg-card">
    <div className="yg-icon-tile"><Search size={30}/></div>
    <h3>زائر بدون حساب</h3>
    <p>تقدر تتفرج على الدليل والخريطة، وتشوف تفاصيل أي مكان منشور كاملة قبل ما تروح. الحساب مش شرط أبدًا للتصفح.</p>
    <Checks items={[
     'دوّر بالاسم أو التصنيف (مطعم، كافيه، ترفيه) وتصفح الخريطة',
     'شوف العنوان والهاتف والمواعيد والوصف وصور المكان وموقعه على الخريطة',
     'احفظ أماكن في «المحفوظات» على جهازك الحالي — من غير حساب، وبتختفي لو مسحت بيانات المتصفح أو فتحت من جهاز تاني',
     'فلتر «عروض» و«مفتوح الآن» في الاستكشاف يوصّلك للي شغال دلوقتي وعليه عرض',
     'قيّم أي مكان بالنجوم واكتب رأيك من تبويب «التقييمات» في صفحته — تقييمك بيظهر للزوار على طول',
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
     'وتبعت رسالة خاصة لصاحب أي مكان من زرار «ابعت رسالة» في صفحته — وردّه بيجيلك في نفس المحادثة لما تفتحها تاني',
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

  <div className="yg-chapter-head" style={{marginTop:44}}><h3 id="yg-register-title" style={{fontSize:22}}>التسجيل والتحقق خطوة بخطوة</h3><span className="yg-rule"/></div>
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

 <section id="owner-guide" className="yg-chapter" aria-labelledby="yg-owner-title">
  <div className="yg-chapter-head"><h2 id="yg-owner-title">دليل أصحاب الأماكن خطوة بخطوة</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">عندك مكان وعايز تعرفه لأهل شبين الكوم؟ دي خطواتك من أول التسجيل لحد النشر والمتابعة — والإدراج الأساسي مجاني بالكامل.</p>
  <div className="gp-grid">
   <article className="gp-card">
    <h3>أضف مكانك وانشره</h3>
    <ol className="gp-steps">
     <li>اعمل حسابك من صفحة الحساب — كل حساب جديد بيبقى صاحب مكان تلقائيًا.</li>
     <li>من «مساحة صاحب المكان» املى الاسم والنوع والعنوان والمواعيد والنبذة، وحدد موقعك على الخريطة بالإحداثيات.</li>
     <li>ارفع صور مكانك، وملف المنيو كاملًا (PDF أو صورة) من «ملفات المكان» — أو اكتب الأصناف يدويًا، الاتنين شغالين.</li>
     <li>عايز فيديو؟ الصق لينك يوتيوب أو فيميو أو ملف فيديو مباشر، أو ارفع ملف فيديو بنفسك — الزائر هيشوفه جوه صفحة مكانك.</li>
     <li>احفظ المسودة وابعتها للمراجعة من قائمة «أماكني والمسودات» — وحالة الطلب بتتبعها من شارة المكان وكارت «طلبات المراجعة الحالية». المكان بيظهر للعامة بعد موافقة المراجع بس.</li>
    </ol>
   </article>
   <article className="gp-card">
    <h3>تابع مكانك وطوّره</h3>
    <ol className="gp-steps">
     <li><strong>لوحة صاحب المكان</strong> فيها كل حاجة في نظرة واحدة: كروت ملخص فوق (أماكن منشورة/مسودات/طلبات قيد المراجعة + إجمالي الزيارات وتفاعل الزوار آخر ٣٠ يوم)، وقائمة «أماكني والمسودات».</li>
     <li>كل مكان عليه <strong>شارة حالته</strong> (منشور/مسودة/قيد المراجعة/يحتاج تعديل) وتنبيه «كمّل بياناتك» لو ناقصه رقم هاتف أو مواعيد فتح أو منيو — ولو اترفض طلبك هتلاقي سبب المراجع مكتوب تحت في «طلبات المراجعة».</li>
     <li>«رسائل الزوار» ترد عليهم من نفس اللوحة، و«التحليلات والزيارات» توريك مشاهدات كل مكان وضغطات الاتصال والاتجاهات ورسائل الزوار — والإشعارات بتجمع لك كل جديد في مكان واحد.</li>
     <li>مكانك منشور من عندنا ومش مربوط بحسابك؟ افتح صفحته ودوس «أنت صاحب المكان ده؟» واطلب الملكية برقم موبايلك — بتوصلنا طلباتك ولما نتأكد إن الرقم شغال بنربط المكان بحسابك وتبقى إنت صاحبه رسميًا وتقدر تعدّل وترد على زوارك.</li>
     <li>عايز ظهور أكتر؟ شوف قسم «الخدمة الإعلانية» تحت وباقات الظهور المميّز بأسعار بسيطة تبدأ من ٤٩٩ جنيه شهريًا.</li>
    </ol>
   </article>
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
  <div className="yg-cards" style={{marginTop:22}}>
   <section className="guide-feature yg-card">
    <div className="yg-icon-tile is-green"><Store size={30}/></div>
    <h3>صاحب مكان</h3>
    <p>أي حد يسجل من <Link href="/account">صفحة الحساب</Link> بيبقى «صاحب مكان» فورًا — مش مدير. من <Link href="/owner">مساحته</Link> يقدر يدير أماكنه ويتابع طلباته، والنشر مش بيتم إلا بعد موافقة المدير.</p>
    <Checks items={[
     'يضيف أماكنه بالبيانات والإحداثيات وحتى ٤ صور، ويعدّل أو يحذف مسوداته في أي وقت',
     'يختار نوع مكانه — وينفع أكتر من نوع مع بعض (مطعم وكافيه مثلًا) — فيظهر في التصنيفين وفي نتائج البحث تحت كل واحد فيهم',
     'يطبع «بطاقة QR» لمكانه من لوحته (زرار «بطاقة QR» جنب «معاينة») ويحطها على الكاشير — الزبون يمسحها يشوف الصور والمواعيد ويتصل أو يبعت واتساب',
     'يختار مزايا المكان بنفسه (واي فاي، قعدة خارجية، توصيل، باركينج…) من قائمة جاهزة، وبتظهر كشارات في صفحة مكانه وفي الاستكشاف',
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
  <p className="gp-note">وكزوّار كمان: في «استكشف الأماكن» تقدر تفعّل فلتر «مفتوح الآن فقط» وتظبط الترتيب على «الأقرب إليّ» عشان تلاقي خروجة شغّالة قريبة منك على طول.</p>
 </section>

 <section id="advertise-guide" className="yg-chapter" aria-labelledby="yg-adv-title">
  <div className="yg-chapter-head"><h2 id="yg-adv-title">الخدمة الإعلانية — خلي مكانك يتشاف</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">عندك مكان منشور وعايز ناس أكتر تلاقيه قبل أي مكان تاني؟ الخدمة الإعلانية بتدي مكانك أولوية ظهور في الواجهة ونتائج البحث — وبنفس الصفحة الاحترافية اللي بتحكي قصة مكانك بالصور والمنيو والعروض.</p>
  <div className="gp-grid">
   <article className="gp-card">
    <h3><Megaphone size={19}/> يعني إيه خدمة إعلانية؟</h3>
    <ol className="gp-steps">
     <li>الإدراج في الدليل مجاني دايمًا — تضيف مكانك وتبعته للمراجعة ويتنشر بعد الموافقة من غير أي فلوس.</li>
     <li>الخدمة الإعلانية خطوة بعد النشر: مكانك يظهر في قسم «خروجات تستاهل التجربة» في الصفحة الرئيسية، ويطلع الأول في نتائج البحث والتصنيفات، وعليه شارة «مكان مميّز».</li>
     <li>الإعلان بييجي بعد المراجعة دايمًا — يعني مكانك موجود فعلًا وبياناته سليمة، والإعلان بيزوّد ظهوره بس.</li>
    </ol>
   </article>
   <article className="gp-card">
    <h3><Crown size={19}/> الباقات ببساطة</h3>
    <ol className="gp-steps">
     <li><strong>الأساسي — مجانية:</strong> إدراج في الدليل والخريطة + صفحة مكان كاملة بالصور والمواعيد وأزرار الاتصال والواتساب والاتجاهات.</li>
     <li><strong>المميّز — ٤٩٩ جنيه شهريًا:</strong> كل اللي فات + ظهور مميّز في واجهة الصفحة الرئيسية وأولوية في البحث وشارة «مكان مميّز».</li>
     <li><strong>شريك النجاح — ١٤٩٩ جنيه شهريًا:</strong> كل اللي فات + مكان ثابت في أقسام الواجهة وبانر إعلاني داخل الدليل وأولوية للعروض والمناسبات.</li>
     <li>الأسعار تبدأ من كده وتتظبط حسب حجم النشاط وموقعه ومدة التعاقد.</li>
    </ol>
   </article>
  </div>
  <article className="gp-card" style={{marginTop:22}}>
   <h3>إزاي تفعّلها في ٣ خطوات؟</h3>
   <ol className="gp-steps">
    <li><strong>أضف مكانك وابعته للمراجعة</strong> من «مساحة صاحب المكان» — مجانًا ومش بياخد دقايق.</li>
    <li><strong>بعد موافقة المراجعة ونشر مكانك، كلّمنا</strong> من <Link href="/contact">صفحة اتصل بنا</Link> واختار الباقة اللي تناسبك — التفعيل بيتم بالتواصل مع الإدارة، من غير دفع أونلاين لسه.</li>
    <li><strong>مكانك يظهر مميّزًا:</strong> شارة «مميّز» على كارت مكانك وأولوية في الواجهة والبحث — والناس بتلاقيك قبل أي حد.</li>
   </ol>
   <Link className="yg-card-link" href="/advertise">شوف صفحة الخدمات الإعلانية والباقات كاملة </Link>
  </article>
 </section>

 <section className="yg-admin-banner">
  <div className="yg-icon-tile"><ShieldCheck size={30}/></div>
  <div>
   <h2 id="yg-admin-title">مدير الموقع</h2>
   <p>المدير حساب واحد خاص بالإدارة، مش بيتنشئ بالتسجيل العام. من <Link href="/admin">لوحة المراجعة</Link> بيراجع الطلبات المرسلة (بما فيها الصور وإحداثيات الموقع)، والموافقة بتنشر النسخة المرسلة في الدليل وعلى الخريطة فورًا، والرفض لازم له سبب. كل قرار بيتسجل في سجل التدقيق.</p>
  </div>
  <Link className="yg-btn-primary" href="/admin">لوحة المراجعة </Link>
 </section>

 <section className="yg-faq" aria-labelledby="yg-faq-title">
  <div className="yg-chapter-head"><h2 id="yg-faq-title">الأسئلة الشائعة</h2><span className="yg-rule"/></div>
  <p className="yg-chapter-sub">أكتر الأسئلة اللي بتوصلنا عن التسجيل ونشر الأماكن والإعلانات، وإجاباتها في مكان واحد.</p>
  <div className="yg-faq-grid">
   <Faq q="لازم أعمل حساب عشان أتفرج على الدليل والخريطة؟" open>لا. التفرج والبحث وحفظ الأماكن على جهازك شغالين من غير حساب. الحساب لازم بس لو عايز تضيف مكانك أو تبعته للمراجعة.</Faq>
   <Faq q="إزاي أضيف مكاني؟">سجّل من <Link href="/account">صفحة الحساب</Link> — أي إيميل بيسجل بيبقى «صاحب مكان» فورًا. من <Link href="/owner">مساحة صاحب المكان</Link> املأ بيانات مكانك (الاسم، النوع، العنوان، الهاتف، المواعيد، النبذة، وإحداثيات الموقع اختياريًا من العنوان) وارفع حتى ٤ صور، وبعدين دوس «إرسال للمراجعة». تقدر كمان تستورد كذا مكان مرة واحدة من ملف CSV.</Faq>
   <Faq q="إمتى يظهر مكاني في الدليل وعلى الخريطة؟">بعد ما المدير يراجع طلبك ويوافق عليه. الموافقة بتنشر النسخة المرسلة كاملة — البيانات والصور والإحداثيات — في الدليل وعلى الخريطة. والرفض بيوصلك بسبب مكتوب تقدر تعدّل على أساسه وتبعت تاني.</Faq>
   <Faq q="صور مكاني هتظهر للعامة؟">الصور بتوصل المراجع مع الطلب الأول، وبعد الموافقة بتظهر مع المكان في الدليل وعلى الخريطة. النسخة المرسلة ثابتة: لو عدّلت مسودتك بعد الإرسال، الطلب اللي عند المراجع مش بيتغير.</Faq>
   <Faq q="عملولي حساب يدوي بكلمة سر مؤقتة، أعمل إيه؟">عند أول دخول حسابك بيكون مقفول: غيّر كلمة السر من داخل حسابك وسجّل دخول تاني بالكلمة الجديدة. بعد كده بتشتغل زي أي صاحب مكان بالظبط.</Faq>
   <Faq q="مكاني منشور من عندكم ومش مربوط بحسابي، أعمل إيه؟">ده بيحصل لما الإدارة تنشر مكانك من غير حساب مرتبط بيك. افتح صفحة مكانك ودوس «أنت صاحب المكان ده؟» واطلب الملكية برقم موبايل شغال — بنراجع الطلب ونربط المكان بحسابك، ومن ساعتها تقدر تعدّل بياناته وترد على رسائل زواره من مساحتك.</Faq>
   <Faq q="إزاي أفعّل الخدمة الإعلانية لمكاني؟">الأول انشر مكانك مجانًا بعد موافقة المراجعة. بعد النشر كلّمنا من <Link href="/contact">صفحة اتصل بنا</Link> واختار الباقة (المميّز من ٤٩٩ جنيه شهريًا) وهنفعّلها لك. التفاصيل والباقات كلها في <Link href="/advertise">صفحة الخدمات الإعلانية</Link>.</Faq>
  <Faq q="إزاي أثبّت يلا نخرج على موبايلي كتطبيق؟">
   على أندرويد: افتح الموقع في كروم، ودوس <strong>⋮</strong> فوق واختار «تثبيت التطبيق». على آيفون: افتح الموقع في سفاري، ودوس زرار المشاركة اللي تحت، واختار «إضافة إلى الشاشة الرئيسية». الشرح المصوّر خطوة بخطوة في قسم «ثبّت التطبيق على موبايلك» فوق.
  </Faq>
  <Faq q="هفضل مسجل دخول ولا هدخل كل مرة؟">
   هتفضل مسجل دخول — الجلسة محفوظة على جهازك مدة طويلة، فمش هتحتاج تدخل كلمة السر كل مرة تفتح المتصفح. لو الجهاز مشترك سجّل الخروج من صفحة الحساب بعد ما تخلص.
  </Faq>
  <Faq q="هل في تحقق بخطوتين (كود موبايل)؟">
   إنشاء الحساب والدخول الأساسي بكلمة السر بس ومش محتاج أي تطبيق. شاشة كود التحقق المكوّن من ٦ أرقام بتظهر بس للحسابات المفعّل عليها التحقق بخطوتين — وساعتها هتحتاج تطبيق مصادقة زي Microsoft Authenticator تنزّله من المتجر وتاخد منه الكود الحالي. الشرح المصوّر كامل في قسم «الحساب والدخول» فوق.
  </Faq>
  <Faq q="كلمة السر لازم تكون كام حرف؟">
   ١٢ حرفًا على الأقل، واكتبها مرتين (كلمة السر وتأكيد كلمة السر) من غير غلطة. واختار كلمة مختلفة عن باقي حساباتك ومش مستخدمة في مكان تاني.
  </Faq>
  <Faq q="إزاي أحسب الطريق لمكان؟">
   من الدليل أو الخريطة افتح نافذة المكان ودوس «احسب الطريق من موقعي» — الموقع هيطلب إذن موقعك مرة واحدة، وبعدين هيترسم خط مشي بالدقايق والمسافة مع مسار بديل تقدر تبدّل بينهم. أو دوس «الاتجاهات» في صفحة المكان لفتح خرائط جوجل.
  </Faq>
  <Faq q="إزاي أرد على رسائل الزوار؟">من <Link href="/owner">لوحة صاحب المكان</Link> افتح قسم «رسائل الزوار» من السايدبار وهتلاقي كل محادثة بالزائر واسم مكانه — رد عليهم من نفس المحادثة. الزائر لازم يكون مسجل دخول عشان يبعت لك أصلًا، فكل رسالة مربوطة بحساب حقيقي.</Faq>
  <Faq q="طلب مكاني اترفض، أعمل إيه؟">شارة المكان هتبقى «يحتاج تعديل» وسبب المراجع مكتوب تحت في قسم «طلبات المراجعة». عدّل المسودة على أساس السبب (غالبًا ناقص صورة أو رقم تليفون أو مواعيد) وابعتها للمراجعة تاني من زرار «إرسال للمراجعة».</Faq>
  <Faq q="إيه اللي ناقص مكاني؟">اللوحة بتعرض تنبيه «كمّل بياناتك» تحت كل مكان ناقصه: رقم الهاتف، مواعيد الفتح والإغلاق، المنيو، العنوان، الموقع على الخريطة، أو النبذة. كمّل النواقص من زرار «تعديل» قبل الإرسال — ده بيقلل فرصة الرفض وبيخلي صفحتك أغنى للزوار.</Faq>
  </div>
 </section>
</div></main><script type="application/ld+json" dangerouslySetInnerHTML={{__html:ldJson(faqLd([
  {question:'لازم أعمل حساب عشان أتفرج على الدليل والخريطة؟',answer:'لا. التفرج والبحث وحفظ الأماكن على جهازك شغالين من غير حساب. الحساب لازم بس لو عايز تضيف مكانك أو تبعته للمراجعة.'},
  {question:'إزاي أضيف مكاني؟',answer:'سجّل من صفحة الحساب، وأي إيميل بيسجل بيبقى صاحب مكان فورًا. من مساحة صاحب المكان املأ بيانات مكانك وارفع حتى ٤ صور، وبعدين دوس إرسال للمراجعة.'},
  {question:'إمتى يظهر مكاني في الدليل وعلى الخريطة؟',answer:'بعد ما المدير يراجع طلبك ويوافق عليه. الموافقة بتنشر النسخة المرسلة كاملة — البيانات والصور والإحداثيات — في الدليل وعلى الخريطة، والرفض بيوصلك بسبب مكتوب.'},
  {question:'إزاي أثبّت يلا نخرج على موبايلي كتطبيق؟',answer:'على أندرويد: افتح الموقع في كروم واختار تثبيت التطبيق. على آيفون: افتح الموقع في سفاري ودوس زرار المشاركة واختار إضافة إلى الشاشة الرئيسية.'},
  {question:'إزاي أحسب الطريق لمكان؟',answer:'من الدليل أو الخريطة افتح نافذة المكان ودوس احسب الطريق من موقعي — بيطلب إذن موقعك مرة واحدة وهيرسم خط مشي بالدقايق والمسافة مع مسار بديل.'},
  {question:'إزاي أرد على رسائل الزوار؟',answer:'من لوحة صاحب المكان افتح قسم رسائل الزوار من السايدبار، وهتلاقي كل محادثة بالزائر واسم مكانه — رد عليه من نفس المكان.'},
  {question:'إزاي أفعّل الخدمة الإعلانية لمكاني؟',answer:'انشر مكانك مجانًا بعد موافقة المراجعة، وبعدها كلّمنا من صفحة اتصل بنا واختار الباقة، وهنفعّلها لك.'}
]))}}/></>}
