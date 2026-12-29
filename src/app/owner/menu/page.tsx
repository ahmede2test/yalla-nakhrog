import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import OwnerMenuEditor from '@/components/OwnerMenuEditor';

export const metadata = {title: 'منيو المكان | يلا نخرج', robots: {index: false, follow: false}};

export default function OwnerMenuPage() {
  return <><SiteHeader realCatalog/><main className="catalog-page">
    <div className="catalog-wrap" style={{paddingBlock: 28}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap'}}>
        <div>
          <h1 style={{margin: 0, fontSize: 22}}>منيو المكان</h1>
          <p style={{margin: '6px 0 0', fontSize: 13, color: '#7d726b'}}>أقسام وأصناف بأسعارها — نفس المنيو هو اللي الزائر بيطلب منه، والأسعار بتحسب في الإجمالي تلقائي.</p>
        </div>
        <Link href="/owner" style={{fontWeight: 800, fontSize: 13}}>← مساحة صاحب المكان</Link>
      </div>
      <OwnerMenuEditor/>
    </div>
  </main></>;
}
