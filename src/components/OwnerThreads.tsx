'use client';
import {useCallback, useEffect, useState} from 'react';
import ThreadChat from './ThreadChat';
import type {OwnerThread} from '@/lib/server/place-chat';

function fmtDate(iso: string | null) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ar-EG', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'});
  } catch {
    return '';
  }
}

// Owner inbox: visitor conversations on the owner's own places with an
// unread count, and an inline reply box per conversation.
export default function OwnerThreads() {
  const [threads, setThreads] = useState<OwnerThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/owner/threads', {cache: 'no-store'});
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'تعذّر تحميل الرسائل');
      setThreads(Array.isArray(data?.threads) ? data.threads : []);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر تحميل الرسائل');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return <section className="owner-threads" aria-label="رسائل الزوار">
    <div className="owner-threads-head">
      <h2>رسائل الزوار</h2>
      <button type="button" onClick={() => void load()} disabled={loading}>تحديث</button>
    </div>
    {loading ? <p>بنحمّل رسائلك…</p>
      : error ? <p role="alert">{error}</p>
      : threads.length === 0 ? <p>لسه مفيش رسائل من الزوار على أماكنك. لما زائر يبعت رسالة من صفحة مكانك هتظهر هنا.</p>
      : <ul className="owner-threads-list">
          {threads.map((t) => <li key={t.thread_id} className="owner-thread-item">
            <button type="button" className="owner-thread-open" onClick={() => setOpenId(openId === t.thread_id ? null : t.thread_id)} aria-expanded={openId === t.thread_id}>
              <span className="owner-thread-main"><strong>{t.place_name}</strong> — {t.visitor_email || 'زائر'}</span>
              <span className="owner-thread-last">{t.last_body || '—'}</span>
              <span className="owner-thread-meta">{fmtDate(t.last_at)}{t.unread_count > 0 && <span className="owner-thread-unread">{t.unread_count} جديد</span>}</span>
            </button>
            {openId === t.thread_id && <ThreadChat placeId={t.place_id} threadId={t.thread_id} placeName={t.place_name} me="owner"/>}
          </li>)}
        </ul>}
  </section>;
}
