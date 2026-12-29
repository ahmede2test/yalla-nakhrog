'use client';
import {useEffect, useState} from 'react';
import Link from 'next/link';
import {createPortal} from 'react-dom';
import {Coffee, Gamepad2, Send, UtensilsCrossed, X} from 'lucide-react';
import ThreadChat from './ThreadChat';

type Props = {
  placeId: string;
  placeName: string;
  category: 'restaurant' | 'cafe' | 'entertainment';
  imageCount: number;
};

type ChatState = 'idle' | 'loading' | 'ready' | 'login' | 'own' | 'error';

function Glyph({category, size = 20}: {category: Props['category']; size?: number}) {
  if (category === 'restaurant') return <UtensilsCrossed size={size}/>;
  if (category === 'cafe') return <Coffee size={size}/>;
  return <Gamepad2 size={size}/>;
}

// «ابعت رسالة» cover CTA + chat modal, mirroring the reference: a private
// conversation with the place owner. Requires a signed-in visitor; owners
// opening their own place are pointed to their workspace inbox instead.
export default function PlaceChat({placeId, placeName, category, imageCount}: Props) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<ChatState>('idle');
  const [threadId, setThreadId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [mounted, setMounted] = useState(false);

  // النافذة جوّه <body> عشان ما تتقصّش من تخطيط الغلاف.
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  async function start() {
    setOpen(true);
    if (state === 'ready' || state === 'loading') return;
    setState('loading');
    setError('');
    try {
      const res = await fetch(`/api/places/${placeId}/thread`, {method: 'POST', cache: 'no-store'});
      const data = await res.json().catch(() => null);
      if (res.status === 401) { setState('login'); return; }
      if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'تعذّر فتح المحادثة');
      if (data?.ownPlace) { setState('own'); return; }
      if (typeof data?.threadId === 'string') {
        setThreadId(data.threadId);
        setState('ready');
        return;
      }
      throw new Error('تعذّر فتح المحادثة');
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'تعذّر فتح المحادثة حاليًا.');
    }
  }

  return <>
    <button type="button" className="pd-cover-cta is-chat" onClick={() => void start()}><Send size={18}/> ابعت رسالة</button>
    {mounted && open && createPortal(<div className="chat-overlay" role="dialog" aria-modal="true" aria-label={`محادثة مع ${placeName}`}>
      <div className="chat-panel">
        <div className="chat-head">
          <span className="chat-avatar" aria-hidden="true">{imageCount > 0 ? <img src={`/api/places/${placeId}/image?n=0&v=2&w=112`} alt="" width={40} height={40}/> : <Glyph category={category}/>}</span>
          <strong>{placeName}</strong>
          <button type="button" className="chat-close" onClick={() => setOpen(false)} aria-label="إغلاق المحادثة"><X size={20}/></button>
        </div>
        {state === 'loading' && <p className="chat-note">بنفتح المحادثة…</p>}
        {state === 'login' && <div className="chat-login">
          <p>سجّل دخولك علشان تبعت رسالة لصاحب {placeName} وتتابع الرد عليها.</p>
          <Link className="chat-login-btn" href="/account">الدخول أو إنشاء حساب</Link>
        </div>}
        {state === 'own' && <div className="chat-login">
          <p>ده مكانك. رسائل الزوار هتوصلك في مساحة صاحب المكان وتقدر ترد عليها من هناك.</p>
        </div>}
        {state === 'error' && <div className="chat-login"><p role="alert">{error}</p></div>}
        {state === 'ready' && threadId && <ThreadChat placeId={placeId} threadId={threadId} placeName={placeName} me="visitor"/>}
      </div>
    </div>, document.body)}
  </>;
}
