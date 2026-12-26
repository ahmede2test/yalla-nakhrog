import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
export default function GuidePage(){return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-hero"><div><span className="catalog-kicker">دليل الاستخدام</span><h1>ابدأ من <em>دليل الأماكن.</em></h1><p>بعد تجهيز الدليل ومراجعة الأماكن، تقدر تبحث وتختار التصنيف وتشوف تفاصيل المكان.</p><p>المحفوظات الحالية على جهازك فقط. التسجيل وإرسال الأماكن لسه غير مفعّلين.</p><Link href="/catalog">افتح دليل الأماكن ←</Link></div></div></div></main></>}
