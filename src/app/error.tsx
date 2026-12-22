'use client';import Link from 'next/link';
export default function ErrorPage({reset}:{error:Error;reset:()=>void}){return <main className="demo-shell"><div className="demo-empty"><h1>حصلت مشكلة بسيطة.</h1><p>جرّب تاني أو ارجع للرئيسية.</p><button className="demo-primary" onClick={reset}>حاول مرة تانية</button>{' '}<Link href="/">الرئيسية</Link></div></main>}
