import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import OwnerBookings from '@/components/OwnerBookings';

export const metadata = {title: 'طلبات وحجوزات | يلا نخرج', robots: {index: false, follow: false}};

export default function OwnerBookingsPage() {
  return <><SiteHeader realCatalog/><main className="catalog-page">
    <div className="catalog-wrap" style={{paddingBlock: 28}}>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap'}}>
        <div>
          <h1 style={{margin: 0, fontSize: 22}}>طلبات وحجوزات أماكنك</h1>
          <p style={{margin: '6px 0 0', fontSize: 13, color: '#7d726b'}}>كل طلب جالك من صفحة المكان — بالاسم والرقم والتفاصيل، والرد بيفتح واتساب على رقم الزائر نفسه.</p>
        </div>
        <Link href="/owner" style={{fontWeight: 800, fontSize: 13}}>← مساحة صاحب المكان</Link>
      </div>
      <OwnerBookings/>
    </div>
  </main></>;
}
