'use client';
import {useCallback, useEffect, useRef, useState} from 'react';
import {Send} from 'lucide-react';
import type {ChatMessage} from '@/lib/server/place-chat';

type Props = {
  placeId: string;
  threadId: string;
  placeName: string;
  // 'visitor' aligns their own messages to the end side; 'owner' treats
  // owner/admin messages as their own. The server is the source of truth
  // for sender_role — this only picks bubble alignment.
  me: 'visitor' | 'owner';
};

function fmtTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString('ar-EG', {hour: '2-digit', minute: '2-digit'});
  } catch {
    return '';
  }
}

export default function ThreadChat({placeId, threadId, placeName, me}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/places/${placeId}/thread?thread=${encodeURIComponent(threadId)}`, {cache: 'no-store'});
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'تعذّر تحميل الرسائل');
      setMessages(Array.isArray(data?.messages) ? data.messages : []);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر تحميل الرسائل');
    } finally {
      setLoading(false);
    }
  }, [placeId, threadId]);

  useEffect(() => {
    void load();
    const t = setInterval(() => { void load(); }, 5000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch(`/api/places/${placeId}/thread/messages`, {
        method: 'POST',
        cache: 'no-store',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({threadId, body}),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'تعذّر إرسال الرسالة');
      setDraft('');
      if (me === 'visitor') { try { void fetch(`/api/places/${placeId}/event`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({kind: 'message'}), keepalive: true}).catch(() => {}); } catch { /* analytics are best-effort */ } }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إرسال الرسالة');
    } finally {
      setSending(false);
    }
  }

  const isMine = (m: ChatMessage) => me === 'visitor' ? m.sender_role === 'visitor' : m.sender_role !== 'visitor';

  return <div className="chat-thread">
    <div className="chat-body" ref={bodyRef} aria-live="polite">
      {loading ? <p className="chat-note">بنحمّل المحادثة…</p>
        : messages.length === 0 ? <div className="chat-welcome">
            <img className="chat-welcome-avatar" src={`/api/places/${placeId}/image?n=0&v=2&w=112`} alt="" width={56} height={56}/>
            <strong>{me === 'visitor' ? `أهلاً بيك في ${placeName} 👋` : `محادثة ${placeName}`}</strong>
            <span>{me === 'visitor' ? 'اسأل اللي تحبه — رسالتك بتوصل لصاحب المكان على طول.' : 'اكتب ردّك على الزائر.'}</span>
            {me === 'visitor' && <div className="chat-quick">
              {['مواعيدكم إيه؟','في مكان للعائلات؟','عايز أحجز ترابيزة'].map((q) => (
                <button key={q} type="button" onClick={() => setDraft(q)}>{q}</button>
              ))}
            </div>}
          </div>
        : messages.map((m) => <div key={m.id} className={`chat-row${isMine(m) ? ' is-mine' : ''}`}>
            <div className="chat-bubble">
              <p>{m.body}</p>
              <time>{fmtTime(m.created_at)}</time>
            </div>
          </div>)}
      {error && <p className="chat-error" role="alert">{error}</p>}
    </div>
    <form className="chat-input-row" onSubmit={send}>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} placeholder="اكتب رسالتك…" aria-label="نص الرسالة"/>
      <button type="submit" className="chat-send" disabled={sending || !draft.trim()} aria-label="إرسال الرسالة"><Send size={18}/></button>
    </form>
  </div>;
}
