'use client';
import {useEffect, useState} from 'react';
import SiteHeader from '@/components/SiteHeader';

type Row = {id: string; name: string; category: string; verified: boolean; plan: string; plan_until: string | null; active_plan: string; days_left: number | null; hidden: boolean};

const PLAN_LABEL: Record<string, string> = {free: 'مجاني', featured: 'مميّز', partner: 'شريك النجاح'};

// شاشة إدارة الباقات — للمدير فقط. كل مكان: الباقة، تاريخ الانتهاء، والتوثيق.
export default function AdminPackagesPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setState('loading');
    try {
      const res = await fetch('/api/admin/plans', {cache: 'no-store'});
      const data = await res.json().catch(() => null);
      if (!res.ok) { setState('error'); setMsg(data?.error || 'مالكش صلاحية'); return; }
      setRows(Array.isArray(data) ? data : []);
      setState('ready');
    } catch { setState('error'); setMsg('مفيش اتصال'); }
  }
  useEffect(() => { void load(); }, []);

  async function save(row: Row, plan: string, until: string | null, verified: boolean, hidden: boolean) {
    setBusy(row.id); setMsg('');
    try {
      const res = await fetch('/api/admin/plans', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({place: row.id, plan, until: plan === 'free' ? null : until, verified, hidden})});
      const data = await res.json().catch(() => null);
      if (!res.ok) setMsg(data?.error || `تعذّر الحفظ (${res.status})`);
      else { setMsg(`اتحفظ: ${row.name} → ${PLAN_LABEL[plan]}`); await load(); }
    } catch { setMsg('تعذّر الحفظ'); }
    setBusy(null);
  }

  const today = new Date();
  const in30 = new Date(today.getTime() + 30 * 86400000).toISOString().slice(0, 10);

  return <><SiteHeader realCatalog/><main className="info-page">
    <section className="info-wrap info-section" style={{paddingTop: 26}}>
      <h1 style={{fontSize: 24, margin: '0 0 6px'}}>إدارة الباقات</h1>
      <p style={{color: '#7d726b', fontSize: 13.5, margin: '0 0 16px'}}>حدّد لكل مكان باقته وتاريخ انتهائها. الباقة بتنتهي لوحدها وبترجع «مجاني» تلقائيًا.</p>
      {msg && <p style={{fontWeight: 800, color: msg.startsWith('اتحفظ') ? '#128c4a' : '#b3403f', fontSize: 13.5}}>{msg}</p>}
      {state === 'loading' && <div className="menu-skel" style={{height: 160, borderRadius: 16}}/>}
      {state === 'error' && <p style={{color: '#b3403f', fontWeight: 800}}>{msg || 'تعذّر التحميل'}</p>}
      {state === 'ready' && <div style={{display: 'grid', gap: 12}}>
        {rows.map((row) => <PlanRow key={row.id} row={row} busy={busy === row.id} defaultUntil={in30} onSave={save}/>)}
        {rows.length === 0 && <p>مفيش أماكن.</p>}
      </div>}
    </section>
  </main></>;
}

function PlanRow({row, busy, defaultUntil, onSave}: {row: Row; busy: boolean; defaultUntil: string; onSave: (row: Row, plan: string, until: string | null, verified: boolean, hidden: boolean) => void}) {
  const [plan, setPlan] = useState(row.plan);
  const [until, setUntil] = useState(row.plan_until ?? defaultUntil);
  const [verified, setVerified] = useState(row.verified);
  const [hidden, setHidden] = useState(row.hidden);
  const expiringSoon = row.days_left !== null && row.days_left >= 0 && row.days_left <= 7;
  return <div style={{background: '#fff', border: '1px solid #eee4df', borderRadius: 14, padding: 14, display: 'grid', gap: 10}}>
    <div style={{display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center'}}>
      <strong style={{fontSize: 15}}>{row.name}{row.verified ? <span className="pd-verified" style={{marginInlineStart: 6}}><svg viewBox="0 0 22 22" width="15" height="15" aria-hidden="true"><circle cx="11" cy="11" r="11" fill="#1877F2"/><path d="M6.4 11.4l3 3 6-6.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg></span> : null}</strong>
      <span style={{fontSize: 12.5, color: '#7d726b'}}>
        الحالة: <b style={{color: '#8b3034'}}>{PLAN_LABEL[row.active_plan]}</b>
        {row.plan_until ? ` · لحد ${row.plan_until}` : ''}
        {expiringSoon ? ` · باقي ${row.days_left} يوم` : ''}
      </span>
    </div>
    <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center'}}>
      <select value={plan} onChange={(e) => setPlan(e.target.value)} style={{padding: '8px 10px', borderRadius: 10, border: '1.5px solid #e3d6cd', fontFamily: 'inherit', fontSize: 13.5}}>
        <option value="free">مجاني</option>
        <option value="featured">مميّز</option>
        <option value="partner">شريك النجاح</option>
      </select>
      <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} disabled={plan === 'free'} style={{padding: '8px 10px', borderRadius: 10, border: '1.5px solid #e3d6cd', fontFamily: 'inherit', fontSize: 13.5}}/>
      <label style={{display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700}}>
        <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)}/> موثّق
      </label>
      <label style={{display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: hidden ? '#b3403f' : undefined}}>
        <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)}/> مخفي
      </label>
      <button type="button" disabled={busy} onClick={() => onSave(row, plan, until, verified, hidden)} style={{background: '#128c4a', color: '#fff', border: 0, borderRadius: 10, padding: '9px 16px', fontFamily: 'inherit', fontWeight: 900, fontSize: 13.5, cursor: 'pointer', opacity: busy ? .6 : 1}}>{busy ? 'بيحفظ…' : 'احفظ'}</button>
    </div>
  </div>;
}
