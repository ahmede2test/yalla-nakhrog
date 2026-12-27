import Link from 'next/link';
import { Download, Smartphone } from 'lucide-react';

// Unified site footer (reference composition, wine identity): a brand band
// with the logo, a short pitch and app-install badges — the badges lead to
// the install guide until the app is published on the stores — over the
// تصفح / يلا نخرج columns and the slogan. Every link is a real route.
export default function SiteFooter(){
 return <footer className="site-footer">
  <div className="footer-band">
   <Link href="/" className="footer-band-brand"><img src="/brand/icon-white.svg" alt="شعار يلا نخرج" width={44} height={44}/><span><b>يلا نخرج</b><small>YALLA NAKHROG</small></span></Link>
   <p className="footer-band-pitch">المنصة الأولى لتوثيق الأماكن المعروفة في شبين الكوم<br/>حمّل التطبيق وخليه دليلك في كل خروجاتك ومشاويرك</p>
   <div className="footer-badges">
    <Link href="/guide#install-app" className="store-badge"><Smartphone size={26}/><span><small>ثبّت التطبيق</small><strong>على موبايلك</strong></span></Link>
    <Link href="/guide#install-app" className="store-badge"><Download size={26}/><span><small>نسخة أندرويد</small><strong>حمّل الـAPK</strong></span></Link>
   </div>
  </div>
  <div className="site-footer-inner">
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
