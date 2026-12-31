import {SITE_WHATSAPP} from '@/lib/site-contact';
import {Crown, MessageCircle, CheckCircle2} from 'lucide-react';

// تفعيل الباقة بخطوة واحدة: صاحب المكان بيبعت التحويل واتساب، والمدير بيفعّل من /admin/packages.
export default function OwnerPlanCTA({placeName, phone = '01553500996'}: {placeName?: string; phone?: string}) {
  const name = placeName?.trim() || 'مكاني';
  const msg = `عايز أفعّل باقة لمكان "${name}" على يلا نخرج.\nالباقة: \nالمدة: \nهبعت صورة التحويل.`;
  return <section className="owner-plan-cta">
    <div className="opc-head"><span className="opc-tag"><Crown size={15}/> باقات الظهور</span>
      <h3>خلّي مكانك يطلع الأول</h3>
      <p>الاشتراك بيبدأ من ٤٩٩ ج في الشهر، والتوثيق الأزرق مجانًا مع الباقة المميّزة. التفعيل في نفس اليوم بعد التحويل.</p>
    </div>
    <ul className="opc-steps">
      <li><CheckCircle2 size={16}/> اختار الباقة اللي تناسبك</li>
      <li><CheckCircle2 size={16}/> حوّل المبلغ (فودافون كاش / إنستاباي)</li>
      <li><CheckCircle2 size={16}/> ابعت صورة التحويل واتساب — ونفعّلها فورًا</li>
    </ul>
    <div className="opc-actions">
      <a className="opc-main" href={`https://wa.me/2${phone}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer"><MessageCircle size={17}/> فعّل باقتك على واتساب</a>
      <a className="opc-alt" href="/packages">شوف الباقات والأسعار</a>
    </div>
  </section>;
}
