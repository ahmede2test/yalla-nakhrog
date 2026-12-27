import {notFound} from 'next/navigation';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'معاينة مساحة العمل | يلا نخرج',description:'معاينة تجريبية لمساحة عمل يلا نخرج.',robots:{index:false,follow:false},alternates:{canonical:'/workspace-demo'}};
export default function Page(){notFound();}
