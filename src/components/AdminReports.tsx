'use client';
import {useCallback, useEffect, useState} from 'react';
import AdminClaims from './AdminClaims';
import {Flag, RefreshCw} from 'lucide-react';

type Report = {id: string; place_id: string; place_name: string; reason: string; note: string; status: string; created_at: string};

// Admin-only reports inbox (rendered inside /admin for signed-in admins;
// the API re-checks the admin role on every call).
export default function AdminReports() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const sres = await fetch('/api/account/session', {cache: 'no-store'}); const sdata = sres.ok ? await sres.json().catch(() => null) : null; if (!sdata?.authenticated || sdata?.role !== 'admin') { setReports(null); return; } const res = await fetch('/api/admin/reports', {cache: 'no-store'});
      if (!res.ok) { setReports(null); return; }
      const data = await res.json();
      setReports(Array.isArray(data?.reports) ? data.reports : []);
    } catch { setReports(null); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function handle(id: string) {
    setNotice('');
    try {
      const res = await fetch('/api/admin/reports', {
        method: 'PATCH', cache: 'no-store',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({id}),
      });
      if (!res.ok) throw new Error('failed');
      setReports((current) => (current ?? []).map((r) => r.id === id ? {...r, status: 'handled'} : r));
    } catch { setNotice('تعذّر تحديث البلاغ؛ حدّث القائمة وحاول تاني.'); }
  }

  if (!reports) return <AdminClaims />;
  return <><section className="review-panel" aria-label="بلاغات الزوار">
    <div className="review-panel-head">
      <div><span className="owner-kicker">بلاغات الزوار</span><h2>بلاغات على الأماكن</h2></div>
      <button onClick={() => void load()}><RefreshCw size={17}/> تحديث</button>
    </div>
    {notice && <p role="alert" className="pd-muted">{notice}</p>}
    {reports.length === 0
      ? <p className="pd-muted">مفيش بلاغات وصلت لسه. أي بلاغ من صفحة مكان هيظهر هنا.</p>
      : <div className="review-list">{reports.map((r) => (
          <article key={r.id}>
            <div>
              <span className="review-pill">{r.status === 'handled' ? 'تم التعامل معه' : 'جديد'}</span>
              <h3>{r.place_name}</h3>
              <p>السبب: {r.reason}</p>
              {r.note && <p className="review-description">{r.note}</p>}
              <p className="pd-muted">{new Date(r.created_at).toLocaleString('ar-EG')}</p>
            </div>
            {r.status === 'new' && <div className="review-actions">
              <button className="owner-primary" onClick={() => void handle(r.id)}><Flag size={15}/> اتعاملت مع البلاغ</button>
            </div>}
          </article>
        ))}</div>}
  </section><AdminClaims /></>;
}
