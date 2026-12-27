'use client';
import {useCallback, useEffect, useState} from 'react';
import {BellRing, RefreshCw} from 'lucide-react';

type Notification = {
  key: string;
  kind: 'message' | 'decision';
  place_name: string;
  place_id: string;
  body: string;
  at: string;
  count: number;
  read: boolean;
};

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('ar-EG', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
  } catch {
    return '';
  }
}

// PR #70 owner notification center: unread visitor messages and review
// decisions on the owner's places, with read state persisted server-side.
export default function OwnerNotifications() {
  const [items, setItems] = useState<Notification[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/owner/notifications', {cache: 'no-store'});
      if (!res.ok) { setItems(null); return; }
      const data = await res.json().catch(() => null);
      setItems(Array.isArray(data?.notifications) ? data.notifications : []);
    } catch { setItems(null); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (!items) return null;
  const unread = items.filter((n) => !n.read);

  async function markAllRead() {
    if (busy || unread.length === 0) return;
    setBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/owner/notifications', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({keys: unread.map((n) => n.key)}),
      });
      if (!res.ok) throw new Error('failed');
      setItems((current) => (current ?? []).map((n) => ({...n, read: true})));
    } catch {
      setNotice('تعذّر تعليم التنبيهات كمقروءة؛ حدّث القائمة وحاول تاني.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="owner-notifications" aria-label="تنبيهات المالك">
    <div className="owner-threads-head">
      <h2><BellRing size={18}/> تنبيهاتك {unread.length > 0 && <span className="owner-thread-unread">{unread.length} جديد</span>}</h2>
      <div className="owner-notif-actions">
        {unread.length > 0 && <button type="button" onClick={() => void markAllRead()} disabled={busy}>تعليم الكل كمقروء</button>}
        <button type="button" onClick={() => void load()} disabled={busy}><RefreshCw size={15}/> تحديث</button>
      </div>
    </div>
    {notice && <p role="alert" className="owner-notif-notice">{notice}</p>}
    {items.length === 0
      ? <p>مفيش تنبيهات لسه. لما زائر يبعتلك رسالة أو توصل موافقة على نسخة من أماكنك، هتظهر هنا على طول.</p>
      : <ul className="owner-notif-list">
          {items.map((n) => <li key={n.key} className={`owner-notif-item${n.read ? '' : ' is-unread'}`}>
            <strong>{n.place_name}</strong>
            <span className="owner-notif-body">{n.body}</span>
            <span className="owner-notif-meta">
              {n.kind === 'message' && n.count > 0 && <span className="owner-thread-unread">{n.count} رسائل زوار</span>}
              <time>{fmtDate(n.at)}</time>
            </span>
          </li>)}
        </ul>}
  </section>;
}
