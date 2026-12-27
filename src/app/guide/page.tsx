import Link from 'next/link';
import {Smartphone,Download,Share2,Share,Plus,LockKeyhole,Navigation,MoreVertical,ArrowLeft,Camera,Check,ChevronDown,ClipboardCheck,KeyRound,MapPin,Search,ShieldCheck,Store} from 'lucide-react';
import SiteHeader from '@/components/SiteHeader';

function Faq({q,open=false,children}:{q:string;open?:boolean;children:React.ReactNode}){
 return <details className="faq-item" open={open}><summary>{q}<ChevronDown size={19}/></summary><p>{children}</p></details>;
}
function Checks({items}:{items:string[]}){
 return <ul className="yg-checks">{items.map(item=><li key={item}><Check size={17}/><span>{item}</span></li>)}</ul>;
}

export default function GuidePage(){return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap guide-wrap">
 <section className="yg-hero">
  <span className="yg-kicker"><ClipboardCheck size={15}/> دليل الاستخدام — شبين الكوم</span>
  <h1>كل يوزر ليه <em>شغله.</em></h1>
  <p>يلا نخرج دليل خروجات شبين الكوم والمنوفية. الأماكن بتظهر في الدليل وعلى الخريطة بعد ما صاحب المكان يبعتها ومدير الموقع يوافق عليها — بالصور والإحداثيات اللي صاحب المكان حدّدها بنفسه.</p>
  <div className="yg-hero-actions">
   <Link className="yg-btn-primary" href="/explore">استكشف الأماكن الآن <ArrowLeft size={18}/></Link>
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
    <Link className="yg-card-link" href="/explore">استكشف الأماكن الآن <ArrowLeft size={17}/></Link>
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
    <Link className="yg-card-link" href="/explore">افتح دليل الأماكن <ArrowLeft size={17}/></Link>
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
     <div className="gp-notch"/>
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
    <div className="gp-phone" aria-hidden="true">
     <div className="gp-notch"/>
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
     'تسجيل الدخول بكلمة السر بس — مفيش تحقق بخطوتين مطلوب منك',
     'نسيت كلمة السر؟ من «نسيت كلمة السر» في صفحة الحساب هتوصلك رسالة إعادة تعيين',
    ]}/>
    <Link className="yg-card-link" href="/account">افتح صفحة الحساب <ArrowLeft size={17}/></Link>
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
    <Link className="yg-card-link" href="/add-place">أضف مكانك الآن <ArrowLeft size={17}/></Link>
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
    <Link className="yg-card-link" href="/account">دخول الحساب <ArrowLeft size={17}/></Link>
   </section>
  </div>
  <div className="yg-steps-band">
   <h3>كيف بيتنشر مكان؟</h3>
   <ol className="yg-steps">
    <li className="yg-step"><span className="yg-step-num">١</span><p><strong>صاحب المكان يضيف بياناته وصوره</strong> من مساحته — البيانات الأساسية، والإحداثيات اختياريًا من العنوان، وحتى ٤ صور.</p></li>
    <li className="yg-step"><span className="yg-step-num">٢</span><p><strong>يدوس «إرسال للمراجعة».</strong> النسخة المرسلة بتتجمّد زي ما هي: لو عدّل مسودته بعد الإرسال، الطلب اللي عند المراجع مش بيتغير.</p></li>
    <li className="yg-step"><span className="yg-step-num">٣</span><p><strong>المدير يراجع:</strong> موافقة فالمكان يظهر في الدليل والخريطة بالصور والإحداثيات، أو رفض بسبب واضح يرجع لصاحب المكان.</p></li>
   </ol>
   <Link className="yg-card-link" href="/explore">افتح دليل الأماكن <ArrowLeft size={17}/></Link>
  </div>
 </section>

 <section className="yg-admin-banner">
  <div className="yg-icon-tile"><ShieldCheck size={30}/></div>
  <div>
   <h2>مدير الموقع</h2>
   <p>المدير حساب واحد خاص بالإدارة، مش بيتنشئ بالتسجيل العام. من <Link href="/admin">لوحة المراجعة</Link> بيراجع الطلبات المرسلة (بما فيها الصور وإحداثيات الموقع)، والموافقة بتنشر النسخة المرسلة في الدليل وعلى الخريطة فورًا، والرفض لازم له سبب. كل قرار بيتسجل في سجل التدقيق.</p>
  </div>
  <Link className="yg-btn-primary" href="/admin">لوحة المراجعة <ArrowLeft size={17}/></Link>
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
   لا — مش مطلوب منك أي تحقق بخطوتين. الدخول بكلمة السر بس، فاختار كلمة سر قوية ومش مستخدمة في حسابات تانية.
  </Faq>
  <Faq q="إزاي أحسب الطريق لمكان؟">
   من الدليل أو الخريطة افتح نافذة المكان ودوس «احسب الطريق من موقعي» — الموقع هيطلب إذن موقعك مرة واحدة، وبعدين هيترسم خط مشي بالدقايق والمسافة مع مسار بديل تقدر تبدّل بينهم. أو دوس «الاتجاهات» في صفحة المكان لفتح خرائط جوجل.
  </Faq>
  </div>
 </section>
</div></main></>}
