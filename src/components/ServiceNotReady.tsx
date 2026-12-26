import Link from 'next/link';
// Informational only: does not create accounts, receive details, or enable APIs.
export default function ServiceNotReady({title,description}:{title:string;description:string}){
 return <main className="account-page"><div className="account-wrap"><div className="account-intro"><span>يلا نخرج</span><h1>خروجاتك أحلى <em>معانا.</em></h1><p>بنجهّز الخدمة خطوة بخطوة.</p></div><section className="account-card"><span className="account-eyebrow">الخدمة تحت التجهيز</span><h2>{title}</h2><p>{description}</p><p>لا تدخل بيانات حساب أو مكان في صفحات الاختبار.</p><div className="account-footer"><Link href="/">العودة للرئيسية</Link></div></section></div></main>;
}
