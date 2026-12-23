import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import ServiceNotReady from '@/components/ServiceNotReady';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'استعادة كلمة السر | يلا نخرج',robots:{index:false,follow:false}};
// Do not consume recovery tokens while the agreed manual recovery is unfinished.
export default function Page(){return <><SiteHeader/><ServiceNotReady title="استعادة كلمة السر غير متاحة حاليًا" description="تواصل مع مسؤول التجربة؛ الاستعادة اليدوية لسه تحت التجهيز."/></>}
