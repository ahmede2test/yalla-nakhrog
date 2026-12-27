import Link from 'next/link';
import { Download, Smartphone } from 'lucide-react';

// Unified site footer: the balanced four-column structure the client picked
// (brand with its description, تصفح, يلا نخرج, big slogan) in the wine
// identity, with the app-install badges under the brand description. Every
// link is a real route; badges lead to the install guide until the app is
// published on the stores.
export default function SiteFooter(){
 return <footer className="site-footer">
  <div className="site-footer-inner">
   <div className="site-footer-brand">
    <Link href="/" className="site-footer-logo"><img src="/brand/icon-white.svg" alt="شعار يلا نخرج" width={40} height={40}/>يلا نخرج</Link>
    <p>دليلك للخروجات الحلوة في شبين الكوم.<br/>اكتشف مكانك الجاي، واعمل ذكريات أحلى.</p>
    <div className="footer-badges">
     <Link href="/guide#install-app" className="store-badge"><Smartphone size={24}/><span><small>ثبّت التطبيق</small><strong>على موبايلك</strong></span></Link>
     <Link href="/guide#install-app" className="store-badge"><Download size={24}/><span><small>نسخة أندرويد</small><strong>حمّل الـAPK</strong></span></Link>
    </div>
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
  <div className="site-footer-bottom"><span>© 2026 يلا نخرج. كل الحقوق محفوظة.</span><span>معمول بحب في شبين الكوم ♥</span></div>
 </footer>;
}
