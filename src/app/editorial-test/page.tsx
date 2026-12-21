import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import EditorialTest from '@/components/EditorialTest';
export const metadata:Metadata={title:'إدارة أماكن الاختبار | يلا نخرج',robots:{index:false,follow:false}};
export default function Page(){return <><SiteHeader/><EditorialTest/></>}
