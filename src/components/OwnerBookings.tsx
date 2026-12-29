'use client';
import {useEffect, useState} from 'react';
import {MessageCircle} from 'lucide-react';

type Booking = {
  code: string; kind: 'table' | 'order' | 'event'; name: string; mobile: string;
  people?: string | null; day?: string | null; time?: string | null;
  items?: {name: string; qty: number}[] | null; note?: string | null; occasion?: string | null;
  status: 'new' | 'confirmed' | 'done' | 'cancelled'; created_at: string; place_name: string;
};

const KIND: Record<Booking['kind'], {label: string; icon: string}> = {
  table: {label: 'حجز ترابيزة', icon: '🪑'},
  order: {label: 'أوردر', icon: '🛍️'},
  event: {label: 'مناسبة', icon: '🎉'},
};
const STATUS: Record<Booking['status'], string> = {new: 'جديد', confirmed: 'مؤكد', done: 'خلص', cancelled: 'ملغي'};

function waReply(b: Booking) {
  const num = '20' + b.mobile.replace(/\D/g, '').replace(/^0/, '');
  const text = `أهلاً ${b.name} 👋 بخصوص طلبك ${b.code} في ${b.place_name} — الطلب ${STATUS[b.status]}.`;
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

export default function OwnerBookings() {
  const [rows, setRows] = useState<Booking[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'auth' | 'error'>('loading');

  async function load() {
    try {
      const res = await fetch('/api/owner/bookings', {cache: 'no-store'});
      if (res.status === 401) { setState('auth'); return; }
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error();
      setRows(Array.isArray(data?.bookings) ? data.bookings : []);
      setState('ready');
    } catch { setState('error'); }
  }
  useEffect(() => { void load(); }, []);

  async function setStatus(code: string, status: Booking['status']) {
    setRows((r) => r.map((x) => x.code === code ? {...x, status} : x));
    await fetch('/api/owner/bookings', {method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({code, status})}).catch(() => {});
  }

  if (state === 'loading') return <p style={{marginTop: 24, color: '#7d726b'}}>بنحمّل طلباتك…</p>;
  if (state === 'auth') return <p style={{marginTop: 24}}>سجّل دخولك بحساب صاحب المكان عشان تشوف الطلبات. <a href="/account">الدخول</a></p>;
  if (state === 'error') return <p style={{marginTop: 24}}>مش قادرين نحمّل الطلبات دلوقتي. <button onClick={() => void load()}>حاول تاني</button></p>;
  if (rows.length === 0) return <p style={{marginTop: 24, color: '#7d726b'}}>لسه مفيش طلبات. أول ما حد يحجز من صفحة مكانك هيظهر هنا على طول.</p>;

  return <div style={{display: 'grid', gap: 12, marginTop: 20}}>
    {rows.map((b) => (
      <article key={b.code} style={{background: '#fff', border: '1px solid #ece3dc', borderRadius: 16, padding: 14, display: 'grid', gap: 8}}>
        <div style={{display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center'}}>
          <strong style={{fontSize: 15}}>{KIND[b.kind].icon} {KIND[b.kind].label} — {b.place_name}</strong>
          <span style={{fontSize: 12, fontWeight: 800, background: b.status === 'new' ? '#fdf3ef' : '#eef7f1', color: b.status === 'new' ? '#8b3034' : '#1f7a4d', padding: '4px 10px', borderRadius: 999}}>{STATUS[b.status]} · {b.code}</span>
        </div>
        <div style={{fontSize: 13, color: '#3f3934', lineHeight: 1.9}}>
          <div>🙋 {b.name} · <span dir="ltr">{b.mobile}</span></div>
          {b.people && <div>👥 {b.people} أفراد</div>}
          {(b.day || b.time) && <div>🕘 {b.day} {b.time ? '· ' + b.time : ''}</div>}
          {b.occasion && <div>🎈 {b.occasion}</div>}
          {b.items && b.items.length > 0 && <div>📝 {b.items.map((i) => `${i.qty}× ${i.name}`).join('، ')}</div>}
          {b.note && <div>✍️ {b.note}</div>}
        </div>
        <div style={{display: 'flex', gap: 8, flexWrap: 'wrap'}}>
          <a href={waReply(b)} target="_blank" rel="noreferrer" style={{display: 'inline-flex', alignItems: 'center', gap: 7, background: '#128c4a', color: '#fff', borderRadius: 10, padding: '9px 14px', fontWeight: 800, fontSize: 13, textDecoration: 'none'}}><MessageCircle size={16}/> رد على واتساب</a>
          <button type="button" onClick={() => void setStatus(b.code, 'confirmed')} style={{border: '1px solid #d7e6dc', background: '#fff', borderRadius: 10, padding: '9px 14px', fontWeight: 800, fontSize: 13, cursor: 'pointer'}}>تأكيد</button>
          <button type="button" onClick={() => void setStatus(b.code, 'done')} style={{border: '1px solid #eadfd7', background: '#fff', borderRadius: 10, padding: '9px 14px', fontWeight: 800, fontSize: 13, cursor: 'pointer'}}>تم</button>
          <button type="button" onClick={() => void setStatus(b.code, 'cancelled')} style={{border: '1px solid #f0d6d6', background: '#fff', color: '#8b3034', borderRadius: 10, padding: '9px 14px', fontWeight: 800, fontSize: 13, cursor: 'pointer'}}>إلغاء</button>
        </div>
      </article>
    ))}
  </div>;
}
