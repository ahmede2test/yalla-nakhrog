'use client';
import {useEffect,useState} from 'react';

type Profile = {connected: boolean; google?: boolean; name?: string; email?: string; avatar?: string};

// الدخول بجوجل — بيستخدم مزوّد جوجل في Supabase.
// لو فيه حساب مربوط، الزرار بيعرض الاسم والإيميل والصورة.
export default function GoogleSignIn({role}:{role?:'visitor'|'owner'}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/account/oauth/me', {cache: 'no-store'})
      .then(r => (r.ok ? r.json() : null))
      .then((d: Profile | null) => { if (alive && d?.connected) setProfile(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  async function go() {
    setBusy(true); setErr('');
    try {
      const res = await fetch(`/api/account/oauth/google${role==='owner'?'?role=owner':''}`, {cache: 'no-store'});
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) { setErr(data?.error || 'تعذّر الدخول بجوجل'); setBusy(false); return; }
      window.location.href = data.url;
    } catch { setErr('مفيش اتصال'); setBusy(false); }
  }

  const connected = Boolean(profile?.connected);
  const first = (profile?.name || '').trim().split(/\s+/)[0] || '';
  const label = busy ? 'بيفتح جوجل…' : connected ? `تسجيل الدخول باسم ${first || 'حسابك'}` : 'كمّل بجوجل';

  return <div className="google-signin">
    <button type="button" onClick={go} disabled={busy} className={`gs-btn${connected ? ' gs-btn-connected' : ''}`} aria-label={label}>
      {connected && profile?.avatar
        ? <img className="gs-avatar" src={profile.avatar} alt="" width={26} height={26} referrerPolicy="no-referrer" />
        : <span className="gs-avatar gs-avatar-empty" aria-hidden="true">{(first || 'G').slice(0, 1)}</span>}
      <span className="gs-text">
        <span className="gs-label">{label}</span>
        {connected && profile?.email && <span className="gs-email" dir="ltr">{profile.email}</span>}
      </span>
      <svg className="gs-g" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.4a5.5 5.5 0 0 1-2.4 3.6v3h3.8c2.2-2 3.7-5 3.7-8.8z"/>
        <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.8-2.9l-3.8-3c-1 .7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.6-4.9H1.5v3.1A12 12 0 0 0 12 24z"/>
        <path fill="#FBBC05" d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.5a12 12 0 0 0 0 10.8l3.9-3.1z"/>
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.5 6.6l3.9 3.1C6.3 6.9 8.9 4.8 12 4.8z"/>
      </svg>
    </button>
    {err && <p className="gs-err">{err}</p>}
  </div>;
}
