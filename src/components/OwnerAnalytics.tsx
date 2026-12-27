'use client';
import {useCallback, useEffect, useState} from 'react';
import {BarChart3, RefreshCw} from 'lucide-react';

type AnalyticsRow = {
  place_id: string;
  name: string;
  views: number;
  calls: number;
  directions: number;
  messages: number;
  visitor_messages: number;
};

// PR #70 owner analytics: last-30-days counters per owned place (page
// views, call/directions taps, visitor messages). Counts come from the
// place_events log plus the real visitor-message tally (yn_owner_analytics).
export default function OwnerAnalytics() {
  const [rows, setRows] = useState<AnalyticsRow[] | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/owner/analytics', {cache: 'no-store'});
      if (!res.ok) { setRows(null); return; }
      const data = await res.json().catch(() => null);
      setRows(Array.isArray(data?.analytics) ? data.analytics : []);
    } catch { setRows(null); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (!rows) return null;

  return <section className="owner-analytics" aria-label="تحليلات أماكنك">
    <div className="owner-threads-head">
      <h2><BarChart3 size={18}/> أداء أماكنك</h2>
      <button type="button" onClick={() => void load()}><RefreshCw size={15}/> تحديث</button>
    </div>
    <p className="owner-analytics-sub">أرقام آخر ٣٠ يوم: مشاهدات صفحة المكان، وضغطات الاتصال والاتجاهات، ورسائل الزوار.</p>
    {rows.length === 0
      ? <p>لسه معندكش أماكن منشورة بحسابك. أول ما مكانك يتنشر، أرقامه هتظهر هنا.</p>
      : <ul className="owner-analytics-list">
          {rows.map((r) => <li key={r.place_id} className="owner-analytics-item">
            <strong>{r.name}</strong>
            <span className="owner-analytics-stats">
              <span>مشاهدات <b>{r.views}</b></span>
              <span>اتصالات <b>{r.calls}</b></span>
              <span>اتجاهات <b>{r.directions}</b></span>
              <span>رسائل زوار <b>{r.visitor_messages}</b></span>
            </span>
          </li>)}
        </ul>}
  </section>;
}
