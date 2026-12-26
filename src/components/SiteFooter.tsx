import Link from 'next/link';

export default function SiteFooter(){
 return <footer className="site-footer">
  <div className="site-footer-inner">
   <div className="site-footer-brand">
    <Link href="/" className="site-footer-logo"><img src="/brand/icon-white.svg" alt="شعار يلا نخرج" width={38} height={38}/>يلا نخرج</Link>
    <p>دليلك للخروجات في شبين الكوم والمنوفية — مطاعم وكافيهات وأماكن ترفيه. الأماكن بتظهر هنا بعد ما أصحابها يبعتوها وتتوافق عليها المراجعة.</p>
   </div>
   <nav aria-label="استكشف">
    <h3>استكشف</h3>
    <Link href="/">الرئيسية</Link>
    <Link href="/explore">استكشف الأماكن</Link>
    <Link href="/catalog">دليل الأماكن</Link>
    <Link href="/favorites">المحفوظات</Link>
    <Link href="/guide">دليل الاستخدام</Link>
   </nav>
   <nav aria-label="لأصحاب الأماكن">
    <h3>لأصحاب الأماكن</h3>
    <Link href="/add-place">أضف مكانك</Link>
    <Link href="/owner">مساحة صاحب المكان</Link>
    <Link href="/admin">لوحة المراجعة</Link>
    <Link href="/account">حسابي</Link>
   </nav>
  </div>
  <div className="site-footer-bottom">© ٢٠٢٦ يلا نخرج — شبين الكوم، المنوفية</div>
 </footer>;
}
