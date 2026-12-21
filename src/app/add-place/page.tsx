import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
export default function AddPlace(){return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-hero"><div><span className="catalog-kicker">لأصحاب الأماكن</span><h1>مكانك يستاهل <em>يتعرف عليه الناس.</em></h1><p>بنجهّز مساحة تحفظ فيها تفاصيل مكانك وتتابع طلب المراجعة من حسابك.</p><p>الخدمة غير مفعّلة بعد. لن نستقبل بيانات فعلية قبل استكمال الحسابات والمراجعة والأمان.</p><Link href="/add-place/form">افتح مساحة صاحب المكان ←</Link></div></div></div></main></>}
