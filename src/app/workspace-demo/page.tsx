import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import WorkspaceDemo from '@/components/WorkspaceDemo';
export const metadata:Metadata={title:'لوحة العمل التجريبية | يلا نخرج',robots:{index:false,follow:false}};
export default function Page(){return <><SiteHeader/><WorkspaceDemo/></>}
