import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
export default function AddPlace(){return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-hero"><div><span className="catalog-kicker">لأصحاب الأماكن</span><h1>مكانك يستاهل <em>يتعرف عليه الناس.</em></h1><p>خلي تفاصيل مكانك أقرب للناس، وجرّب رحلة الإضافة خطوة بخطوة.</p><p>مثال توضيحي فقط: لا تدخل بيانات حقيقية، ولن يُرسل أو يُنشر أي طلب.</p><Link href="/add-place/form">ابدأ التجربة ←</Link></div></div></div></main></>}
