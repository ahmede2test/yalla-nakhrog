'use client';
import {useEffect, useState} from 'react';
import SiteHeader from '@/components/SiteHeader';

// إعدادات الموقع: رقم التواصل الرسمي المستخدم في كل الأزرار والطلبات.
export default function AdminSettingsPage() {
  const [phone, setPhone] = useState('');
  const [saved, setSaved] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/site-settings', {cache: 'no-store'})
      .then((r) => (r.ok ? r.json() : {}))
      .then((d) => { const v = (d as Record<string, string> | null)?.site_phone ?? ''; setPhone(v); setSaved(v); })
      .catch(() => {});
  }, []);

  async function save() {
    setBusy(true); setMsg('');
    try {
      const res = await fetch('/api/site-settings', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({phone})});
      const data = await res.json().catch(() => null);
      if (!res.ok) setMsg(data?.error || 'تعذّر الحفظ');
      else { setSaved(phone); setMsg('اتحفظ ✅ الرقم الجديد شغال في الموقع'); }
    } catch { setMsg('تعذّر الحفظ'); }
    setBusy(false);
  }

  return <><SiteHeader realCatalog/><main className="info-page">
    <section className="info-wrap info-section" style={{paddingTop: 26, maxWidth: 640}}>
      <h1 style={{fontSize: 24, margin: '0 0 6px'}}>إعدادات الموقع</h1>
      <p style={{color: '#7d726b', fontSize: 13.5, margin: '0 0 18px'}}>رقم التواصل الرسمي اللي بيظهر للزوار وبيتوصل بيه الطلبات. تقدر تغيّره في أي وقت.</p>
      {msg && <p style={{fontWeight: 800, color: msg.startsWith('اتحفظ') ? '#128c4a' : '#b3403f', fontSize: 13.5}}>{msg}</p>}
      <label style={{display: 'grid', gap: 8, fontWeight: 800, fontSize: 13.5}}>
        رقم التواصل (واتساب/اتصال)
        <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))} inputMode="numeric" placeholder="01xxxxxxxxx"
          style={{padding: '11px 13px', borderRadius: 12, border: '1.5px solid #e3d6cd', fontFamily: 'inherit', fontSize: 15, direction: 'ltr', textAlign: 'left'}}/>
      </label>
      <p style={{fontSize: 12.5, color: '#7d726b', marginTop: 8}}>الحالي المحفوظ: <b style={{direction: 'ltr', display: 'inline-block'}}>{saved || '—'}</b></p>
      <button type="button" onClick={save} disabled={busy || phone.length !== 11 || phone === saved}
        style={{marginTop: 14, background: '#128c4a', color: '#fff', border: 0, borderRadius: 12, padding: '12px 20px', fontFamily: 'inherit', fontWeight: 900, fontSize: 14, cursor: 'pointer', opacity: busy || phone.length !== 11 ? .55 : 1}}>
        {busy ? 'بيحفظ…' : 'احفظ الرقم'}
      </button>
    </section>
  </main></>;
}
