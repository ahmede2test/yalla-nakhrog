import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
import {productionRuntime} from '@/lib/server/environment-gate';
import {journeyPreviewEnabled} from '@/lib/server/journey';
import {enabled} from '@/lib/server/drafts';
import {reviewEnabled} from '@/lib/server/reviews';
export const dynamic='force-dynamic';
export default function AddPlace(){
 if(productionRuntime())return <><SiteHeader/><ServiceNotReady title="إضافة الأماكن غير متاحة حاليًا" description="خدمة أصحاب الأماكن لسه تحت التجهيز."/></>;
 const connectedPreview=journeyPreviewEnabled()&&enabled()&&reviewEnabled();
 return <><SiteHeader/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-hero"><div>
  <span className="catalog-kicker">لأصحاب الأماكن</span><h1>مكانك يستاهل <em>يتعرف عليه الناس.</em></h1>
  <p>خلي تفاصيل مكانك أقرب للناس، وجرّب رحلة الإضافة خطوة بخطوة.</p>
  {connectedPreview?<p>نسخة تجريبية: لا تدخل بيانات حقيقية. قد تُحفظ مسودة الاختبار وتُرسل للمراجعة في بيئة الاختبار.</p>:<p>مثال توضيحي فقط: لا تدخل بيانات حقيقية، ولن يُرسل أو يُنشر أي طلب.</p>}
  <Link href="/add-place/form">ابدأ التجربة ←</Link>
 </div></div></div></main></>;
}
