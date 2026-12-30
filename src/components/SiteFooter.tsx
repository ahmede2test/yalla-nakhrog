import Link from 'next/link';

// Unified site footer: the balanced four-column structure the client picked
// (brand with its description, تصفح, يلا نخرج, big slogan) in the wine
// deep green the client chose, with one live image of both store badges (iPhone + Android)
// under the brand description — illustrative until the app is published on the stores. Every
// link is a real route; badges lead to the install guide until the app is
// published on the stores.
export default function SiteFooter(){
 return <footer className="site-footer">
  <div className="site-footer-inner">
   <div className="site-footer-brand">
    <Link href="/" className="site-footer-logo"><img src="/brand/icon.svg" alt="شعار يلا نخرج" width={40} height={40}/>يلا نخرج</Link>
    <p>دليلك للخروجات الحلوة في شبين الكوم.<br/>اكتشف مكانك الجاي، واعمل ذكريات أحلى.</p>
    <img className="footer-badges-img" src="/brand/app-badges.png" alt="تطبيق يلا نخرج — نسخة آيفون على App Store ونسخة أندرويد على Google Play" width={1520} height={330}/>
   </div>
   <nav aria-label="تصفح">
    <h3>تصفح</h3>
    <Link href="/">الرئيسية</Link>
    <Link href="/explore">استكشف الأماكن</Link>
    <Link href="/catalog">التصنيفات</Link>
   </nav>
   <nav aria-label="يلا نخرج">
    <h3>يلا نخرج</h3>
    <Link href="/about">عن المنصة</Link>
    <Link href="/guide">دليل الاستخدام</Link>
    <Link href="/privacy">الخصوصية</Link>
    <Link href="/terms">الشروط</Link>
    <Link href="/contact">اتصل بنا</Link>
    <Link href="/add-place">ضيف مكانك</Link>
    <span>شبين الكوم، المنوفية</span>
   </nav>
   <div className="site-footer-slogan" aria-hidden="true">خروجات أحلى<br/><em>مستنياك.</em> <span>✳</span></div>
  </div>
  <div className="site-footer-bottom"><span>© {new Date().getFullYear()} يلا نخرج. كل الحقوق محفوظة.</span><span>معمول بحب في شبين الكوم ♥</span></div>
 </footer>;
}
