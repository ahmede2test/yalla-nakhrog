import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import ReviewTest from '@/components/ReviewTest';
export const metadata:Metadata={title:'مراجعة تجريبية | يلا نخرج',robots:{index:false,follow:false}};
export default function Page(){return <><SiteHeader/><ReviewTest/></>}
