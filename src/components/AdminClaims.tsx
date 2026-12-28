'use client';
import {useCallback, useEffect, useState} from 'react';
import {KeyRound, RefreshCw} from 'lucide-react';

type Claim = {
  id: string;
  place_id: string;
  place_name: string;
  claimant_id: string;
  claimant_email?: string | null;
  phone: string;
  note?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
};

// PR #70 admin inbox for place ownership claims (rendered inside /admin
// next to the reports inbox; the API + RPC re-check the admin role).
export default function AdminClaims() {
  const [claims, setClaims] = useState<Claim[] | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const sres = await fetch('/api/account/session', {cache: 'no-store'}); const sdata = sres.ok ? await sres.json().catch(() => null) : null; if (!sdata?.authenticated || sdata?.role !== 'admin') { setClaims(null); return; } const res = await fetch('/api/admin/claims', {cache: 'no-store'});
      if (!res.ok) { setClaims(null); return; }
      const data = await res.json().catch(() => null);
      setClaims(Array.isArray(data?.claims) ? data.claims : []);
    } catch { setClaims(null); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (!claims) return null;

  async function decide(id: string, decision: 'approved' | 'rejected') {
    setNotice('');
    try {
      const res = await fetch(`/api/admin/claims/${encodeURIComponent(id)}/decide`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({decision}),
      });
      if (!res.ok) throw new Error('failed');
      setClaims((current) => (current ?? []).map((c) => c.id === id ? {...c, status: decision} : c));
      setNotice(decision === 'approved' ? 'اتنقلت ملكية المكان للحساب الطالب ✅' : 'اترفض الطلب.');
    } catch {
      setNotice('تعذّر تنفيذ القرار؛ حدّث القائمة وحاول تاني.');
    }
  }

  return <section className="review-panel" aria-label="طلبات ملكية الأماكن">
    <div className="review-panel-head">
      <div><span className="owner-kicker"><KeyRound size={16}/> ملكية الأماكن</span><h2>طلبات المطالبة بالملكية</h2></div>
      <button onClick={() => void load()}><RefreshCw size={17}/> تحديث</button>
    </div>
    <p className="pd-muted">أصحاب أماكن منشورة بيطلبوا يربطوا المكان بحساباتهم. كلم الطالب على رقمه للتأكد قبل الاعتماد — الاعتماد بينقل الملكية فورًا.</p>
    {notice && <p role="status" className="pd-muted">{notice}</p>}
    {claims.length === 0
      ? <p className="pd-muted">مفيش طلبات ملكية وصلت لسه.</p>
      : <div className="review-list">{claims.map((c) => (
          <article key={c.id}>
            <div>
              <span className="review-pill">{c.status === 'pending' ? 'جديد' : c.status === 'approved' ? 'اتقبلت الملكية' : 'اترفض'}</span>
              <h3>{c.place_name}</h3>
              <p>الطالب: {c.claimant_email || c.claimant_id}</p>
              <p>الموبايل: <span dir="ltr">{c.phone}</span></p>
              {c.note && <p className="review-description">{c.note}</p>}
              <p className="pd-muted">{new Date(c.created_at).toLocaleString('ar-EG')}</p>
            </div>
            {c.status === 'pending' && <div className="review-actions">
              <button className="owner-primary" onClick={() => void decide(c.id, 'approved')}><KeyRound size={15}/> اعتماد ونقل الملكية</button>
              <button className="review-reject" onClick={() => void decide(c.id, 'rejected')}>رفض الطلب</button>
            </div>}
          </article>
        ))}</div>}
  </section>;
}
