'use client';
import {useEffect, useState} from 'react';
import Link from 'next/link';
import {KeyRound} from 'lucide-react';

// PR #70 ownership claim: shown on published places that are not owned by
// the current account. The signed-in owner-to-be leaves a phone number;
// an admin verifies and transfers ownership from the admin inbox
// (AdminClaims). Hidden entirely once the place is yours.
export default function ClaimPlace({placeId, placeName}: {placeId: string; placeName: string}) {
  const [state, setState] = useState<'checking' | 'hidden' | 'login' | 'form' | 'sending' | 'done'>('checking');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let on = true;
    (async () => {
      try {
        const res = await fetch(`/api/places/${encodeURIComponent(placeId)}/claim-info`, {cache: 'no-store'});
        const data = await res.json().catch(() => null);
        if (!on) return;
        const info = data?.info;
        if (!info?.exists || !info.unclaimed) { setState('hidden'); return; }
        setState(info.signedIn ? 'form' : 'login');
      } catch { if (on) setState('hidden'); }
    })();
    return () => { on = false; };
  }, [placeId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === 'sending') return;
    setState('sending');
    setError('');
    try {
      const res = await fetch(`/api/places/${encodeURIComponent(placeId)}/claim`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({phone: phone.trim(), note: note.trim() || undefined}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'تعذّر إرسال الطلب');
      setState('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إرسال الطلب');
      setState('form');
    }
  }

  if (state === 'checking' || state === 'hidden') return null;
  if (state === 'login') {
    return <div className="claim-place">
      <strong>أنت صاحب «{placeName}»؟</strong>
      <p>سجّل دخولك بحسابك واطلب ملكية المكان من هنا — هنتحقق من رقم موبايلك ونربط المكان بحسابك.</p>
      <Link className="claim-place-btn" href="/account">الدخول أو إنشاء حساب</Link>
    </div>;
  }
  if (state === 'done') {
    return <div className="claim-place" role="status">
      <strong>وصل طلبك للإدارة ✅</strong>
      <p>هنراجع بياناتك ونكلّمك على الرقم اللي سيبته. أول ما تتقبل الملكية، المكان هيظهر في مساحة صاحب المكان بتاعتك.</p>
    </div>;
  }
  return <form className="claim-place" onSubmit={submit}>
    <strong><KeyRound size={16}/> أنت صاحب «{placeName}»؟</strong>
    <p>اطلب ملكية المكان بحسابك: سيب رقم موبايل شغال، وفريقنا هيتحقق ويكتّب المكان على حسابك.</p>
    <label>رقم الموبايل
      <input type="tel" dir="ltr" required minLength={8} maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx"/>
    </label>
    <label>ملاحظة (اختياري)
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="مثلًا: المكان شغال من ٢٠٢٠ وصاحبه أبويا"/>
    </label>
    {error && <p role="alert" className="claim-place-error">{error}</p>}
    <button type="submit" className="claim-place-btn" disabled={state === 'sending'}>{state === 'sending' ? 'بنبعت الطلب…' : 'اطلب ملكية المكان'}</button>
  </form>;
}
