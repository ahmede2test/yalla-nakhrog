import {stagingLoginCaptchaRequired} from '@/lib/server/drafts';
import {notFound} from 'next/navigation';
import {productionRuntime} from '@/lib/server/environment-gate';
import type {Metadata} from 'next';
import SiteHeader from '@/components/SiteHeader';
import ReviewTest from '@/components/ReviewTest';
export const metadata:Metadata={title:'مراجعة تجريبية | يلا نخرج',description:'صفحة اختبار داخلية لمراجعة الأماكن التجريبية في يلا نخرج.',robots:{index:false,follow:false},alternates:{canonical:'/review-test'}};
export const dynamic='force-dynamic';
export default function Page(){if(productionRuntime())notFound();return <><SiteHeader/><ReviewTest captchaLoginViaAccount={stagingLoginCaptchaRequired()}/></>}
