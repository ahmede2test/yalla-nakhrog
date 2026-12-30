import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import { ArrowLeft, Crown, Image as ImageIcon, Megaphone, Search, Sparkles } from 'lucide-react';

export const metadata: Metadata = {
 alternates: { canonical: '/advertise' },
 title: 'إعلان مطعمك أو كافيهك في شبين الكوم — باقات أصحاب الأماكن | يلا نخرج',
 description: 'خلّي مكانك يتشاف أكتر في دليل يلا نخرج: ظهور مميز في الواجهة والبحث وباقات إعلانية لأصحاب الأماكن في شبين الكوم.',
};

export default function AdvertisePage(){
 return <><SiteHeader realCatalog/><main className="info-page">
  <section className="info-hero"><div className="info-wrap info-hero-grid">
   <div>
    <span className="info-kicker"><Megaphone size={16}/> لأصحاب الأماكن</span>
    <h1>خلي مكانك <em>يتشاف</em></h1>
    <p>يلا نخرج بيوصل أماكن شبين الكوم للناس اللي بتدوّر على خروجة. الخدمات الإعلانية بتدي مكانك أولوية ظهور في الواجهة ونتائج البحث — بنفس الصفحة الاحترافية اللي بتحكي قصة مكانك بالصور والمنيو والعروض والفروع.</p>
    <div className="info-links">
     <Link className="info-primary" href="#packages">شوف الباقات <Crown size={17}/></Link>
     <Link className="info-secondary" href="/add-place">أضف مكانك مجانًا</Link>
     <Link className="info-secondary" href="/owner-pitch">العرض الكامل لصاحب المكان</Link>
    </div>
   </div>
   <div className="info-art adv-art" aria-hidden="true"><Megaphone size={76}/></div>
  </div></section>

  <section className="info-wrap info-section">
   <div className="info-section-heading">
    <span className="info-kicker">الخدمات</span>
    <h2>اللي بنقدّمه لمكانك</h2>
    <p>كل مكان بينشر في الدليل بيمر بمراجعة بشرية الأول — الإعلان بييجي بعد النشر وبيزوّد ظهور مكان موجود فعلًا ومحترم.</p>
   </div>
   <div className="adv-grid">
    <article className="adv-card">
     <span className="adv-icon"><Sparkles size={22}/></span>
     <h3>مكان مميّز في الواجهة</h3>
     <p>مكانك يظهر في قسم «خروجات تستاهل التجربة» في الصفحة الرئيسية — أول حاجة عين الزائر بتشوفها لما يفتح الموقع.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><Search size={22}/></span>
     <h3>أولوية في البحث والتصنيفات</h3>
     <p>لما حد يدور بالاسم أو النوع أو المنطقة، مكانك يطلع في النتايج الأول ضمن الباقات المميّزة.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><ImageIcon size={22}/></span>
     <h3>صفحة أغنى بالمحتوى</h3>
     <p>صور ومنيو وعروض وفروع وساعات عمل ورسائل زوار — صفحة كاملة تحكي قصة مكانك وتخلّي الزائر يثق وييجي.</p>
    </article>
   </div>
  </section>

  <section className="info-wrap info-section">
   <div className="info-section-heading">
    <span className="info-kicker">ازاي تشتغل؟</span>
    <h2>٣ خطوات وبس</h2>
   </div>
   <div className="adv-steps">
    <div className="adv-step">
     <span>١</span>
     <h3>أضف مكانك وابعته للمراجعة</h3>
     <p>من مساحة صاحب المكان تملى البيانات والصور والإحداثيات وتبعت الطلب — ده مجانًا ومش بياخد دقايق.</p>
    </div>
    <div className="adv-step">
     <span>٢</span>
     <h3>فعّل الخدمة الإعلانية</h3>
     <p>بعد موافقة المراجعة ونشر مكانك، كلّمنا من صفحة اتصل بنا وهنفعّل الباقة اللي تناسبك.</p>
    </div>
    <div className="adv-step">
     <span>٣</span>
     <h3>مكانك يظهر مميّزًا</h3>
     <p>شارة «مميّز» على كارت مكانك وأولوية في الواجهة والبحث — والناس بتلاقيك قبل أي حد.</p>
    </div>
   </div>
  </section>

  <section className="info-wrap info-section">
   <div className="info-section-heading">
    <span className="info-kicker">ليه تدّينا بيانات مكانك؟</span>
    <h2>بياناتك في إيد أمينة — وإنت اللي بتتحكم فيها</h2>
   </div>
   <div className="adv-grid">
    <article className="adv-pack">
     <h3>مفيش عمولة</h3>
     <ul><li>إحنا مش بناخد نسبة من أي طلب أو حجز.</li><li>الزائر بيتعامل معاك على طول — واتساب أو تليفون.</li></ul>
    </article>
    <article className="adv-pack">
     <h3>إنت اللي تعدّل</h3>
     <ul><li>الصور والمنيو والمواعيد بتتعدّل من مساحتك في أي وقت.</li><li>مساحة المكان بتظهر لك إنت بس — محدش بيشوف بياناتك.</li></ul>
    </article>
    <article className="adv-pack">
     <h3>مفيش حساب للزائر</h3>
     <ul><li>الزائر بيطلب أو يحجز باسمه ورقم موبايله بس.</li><li>مفيش بيانات دفع ولا تسجيل عندنا خالص.</li></ul>
    </article>
   </div>
   <p className="adv-note">لو حبيت تسحب مكانك أو تعدّل بياناته، ده حقك في أي وقت — من غير أي التزام أو غرامة.</p>
  </section>

  <section className="info-wrap info-section" id="packages">
   <div className="info-section-heading">
    <span className="info-kicker"><Crown size={15}/> الباقات</span>
    <h2>اختار الباقة اللي تناسبك</h2>
    <p>كل الباقات بتشمل الإدراج في الدليل وصفحة المكان الكاملة — الفرق في مستوى الظهور.</p>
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
   <p className="adv-note">الأسعار تبدأ من كده وتتظبط حسب حجم النشاط وموقعه ومدة التعاقد — التفعيل بيتم بالتواصل مع الإدارة من <Link href="/contact">صفحة اتصل بنا</Link>، من غير دفع أونلاين لسه.</p>
  </section>

  <section className="info-wrap info-section">
   <div className="info-section-heading">
    <span className="info-kicker">الفرق ببساطة</span>
    <h2>إيه اللي بيزيد لما تدفع؟</h2>
    <p>الظهور مش الخدمة — الخدمة الأساسية مجانية بالكامل. اللي بتدفع فيه هو إن مكانك يبقى قدام الناس الأول.</p>
   </div>
   <div style={{overflowX:'auto',border:'1px solid #eee4df',borderRadius:16,background:'#fff'}}>
    <table style={{width:'100%',borderCollapse:'collapse',fontSize:14,minWidth:520}}>
     <thead><tr style={{background:'#f7efe8',color:'#8b3034'}}>
      <th style={{textAlign:'start',padding:'12px 14px',fontWeight:800}}>الميزة</th>
      <th style={{padding:'12px 14px',fontWeight:800}}>أساسي (مجاني)</th>
      <th style={{padding:'12px 14px',fontWeight:800}}>مميّز ٤٩٩ ج</th>
      <th style={{padding:'12px 14px',fontWeight:800}}>شريك ١٤٩٩ ج</th>
     </tr></thead>
     <tbody>
      {[
        ['صفحة مكان كاملة (صور + وصف + مواعيد)','✓','✓','✓'],
        ['ظهور في نتائج البحث والخريطة','✓','✓','✓'],
        ['منيو بأصناف وأسعار أو صورة/PDF','✓','✓','✓'],
        ['أزرار اتصال وواتساب واتجاهات','✓','✓','✓'],
        ['ترتيب أول في الرئيسية والتصنيفات','—','✓','✓'],
        ['شارة «مكان مميّز»','—','✓','✓'],
        ['مكان ثابت في الواجهة + بانر','—','—','✓'],
        ['أولوية عرض العروض والمناسبات','—','—','✓']
      ].map((row)=>(
       <tr key={row[0]} style={{borderTop:'1px solid #f1e7e0'}}>
        {row.map((cell,i)=><td key={i} style={{padding:'11px 14px',textAlign:i===0?'start':'center',color:cell==='—'?'#c0b4ac':'#3f3934',fontWeight:i===0?700:600}}>{cell}</td>)}
       </tr>))}
     </tbody>
    </table>
   </div>
   <p className="adv-note">أول ١٠٠ مكان مجانًا بالكامل — والترقية اختيارية في أي وقت.</p>
  </section>

  <section className="info-wrap info-section">
   <div className="info-section-heading">
    <span className="info-kicker">خطة التطوير</span>
    <h2>المشروع بيكبر خطوة خطوة</h2>
    <p>دي أهم اللي وصلناله — واللي جاي في الطريق لأصحاب الأماكن والزوار.</p>
   </div>
   <div className="adv-grid">
    <article className="adv-card">
     <span className="adv-icon"><Sparkles size={22}/></span>
     <h3>وصل حديثًا</h3>
     <p>فلتر «مفتوح الآن» وترتيب «الأقرب إليّ»، تنبيهات فورية لصاحب المكان، تحليلات أداء المكان، والمطالبة بملكية مكان منشور.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><Megaphone size={22}/></span>
     <h3>شغالين عليه</h3>
     <p>دفع اشتراكات الباقات أونلاين، وإظهار الأماكن المميّزة في الواجهة والبحث حسب خطتك المتعاقد عليها.</p>
    </article>
    <article className="adv-card">
     <span className="adv-icon"><Crown size={22}/></span>
     <h3>جاي قريبًا</h3>
     <p>مدن جديدة حوالين شبين الكوم، وتنبيهات دفع فورية على موبايلك مع كل رسالة زائر جديدة.</p>
    </article>
   </div>
  </section>

  <section className="info-wrap info-section">
   <div className="info-bottom">
    <h2>جاهز تخلّي الناس تعرف طريقها ليك؟</h2>
    <p>أضف مكانك دلوقتي مجانًا — وبعد النشر كلّمنا عن الباقة اللي تخليه يتشاف أكتر.</p>
    <div className="info-links">
     <Link className="info-primary" href="/add-place">أضف مكانك <ArrowLeft size={17}/></Link>
    </div>
   </div>
  </section>
 </main></>;
}
