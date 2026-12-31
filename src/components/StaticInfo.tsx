import Link from 'next/link';import SiteHeader from './SiteHeader';
export default function StaticInfo({title,eyebrow,legal,children}:{title:string;eyebrow?:string;legal?:boolean;children:React.ReactNode}){
 return <><SiteHeader/><main className="demo-shell"><article className={legal?'demo-narrow demo-legal':'demo-narrow'}>{eyebrow&&<span className="demo-eyebrow">{eyebrow}</span>}<h1>{title}</h1>{children}<Link className="demo-outline" href="/">العودة للرئيسية</Link></article></main></>
}
