'use client';
import {useEffect, useMemo, useState} from 'react';
import {Plus, Trash2, Upload, ClipboardPaste, Save, ImagePlus} from 'lucide-react';

type Item = {name: string; price: string; description?: string; section?: string; image?: string};
type Place = {id: string; name: string};

const SEP = /\t|,|;|\|/;

// نفس ترتيب الأعمدة اللي بيتوقعها الإكسل/الشيت: القسم، الصنف، السعر، الوصف
function parseRows(text: string): Item[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const cols = line.split(SEP).map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length === 1) return {name: cols[0], price: '', section: ''};
    if (cols.length === 2) return /^\d/.test(cols[1]) ? {name: cols[0], price: cols[1], section: ''} : {section: cols[0], name: cols[1], price: ''};
    return {section: cols[0], name: cols[1], price: cols[2], description: cols[3] || ''};
  }).filter((i) => i.name && !/^(الصنف|الاسم|name|item)$/i.test(i.name));
}

// ضغط الصورة في المتصفح قبل الرفع: أقصى 1400 بكسل وJPEG — عشان الملفات
// الكبيرة متبقاش مشكلة ولا تستهلك تخزين ولا تبطّأ الصفحة على الموبايل.
async function compressImage(file: File): Promise<Blob> {
  if (file.size < 400 * 1024 && file.type === 'image/jpeg') return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  return blob ?? file;
}

// رفع مباشر من المتصفح للمخزن عبر رابط موقّع — الملفات الكبيرة (PDF منيو)
// مش بتعدي على سيرفر الموقع فمفيش حد لحجم الطلب.
async function uploadDirect(place: string, kind: 'item' | 'file', blob: Blob): Promise<{url?: string; error?: string}> {
  const sign = await fetch('/api/owner/media/sign', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({place, kind, type: blob.type})});
  const out = await sign.json().catch(() => null);
  if (!sign.ok || !out?.uploadUrl) return {error: out?.error || `تعذّر تجهيز الرفع (${sign.status})`};
  const put = await fetch(out.uploadUrl, {method: 'PUT', headers: {'content-type': blob.type, 'x-upsert': 'true'}, body: blob});
  if (!put.ok) return {error: `تعذّر الرفع (${put.status})`};
  return {url: out.url};
}

export default function OwnerMenuEditor() {
  const [places, setPlaces] = useState<Place[]>([]);
  const [place, setPlace] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'auth' | 'error'>('loading');
  const [paste, setPaste] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [section, setSection] = useState('');
  const [uploading, setUploading] = useState<number | null>(null);
  const [menuFile, setMenuFile] = useState<{url: string; kind: 'image' | 'pdf'} | null>(null);
  const [menuBusy, setMenuBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch('/api/owner/menu', {cache: 'no-store', signal: ctrl.signal}).finally(() => clearTimeout(timer));
        if (res.status === 401) { setState('auth'); return; }
        const data = await res.json().catch(() => null);
        let list: Place[] = Array.isArray(data?.places) ? data.places.map((d: Place) => ({id: d.id, name: d.name})) : [];
        if (!list.length) {
          const fallback = await fetch('/api/drafts', {cache: 'no-store'}).then((r) => r.json()).catch(() => null);
          list = (fallback?.drafts || fallback?.places || []).map((d: Place) => ({id: d.id, name: d.name}));
        }
        setPlaces(list);
        const wanted = new URLSearchParams(window.location.search).get('place');
        const pick = list.find((p) => p.id === wanted);
        if (pick) setPlace(pick.id);
        else if (list[0]) setPlace(list[0].id);
        setState('ready');
      } catch { setState('error'); }
    })();
  }, []);

  useEffect(() => {
    if (!place) return;
    // كل مكان ليه منيو مستقل: بنفضّي الحالة القديمة وبنعرض هيكل التحميل
    // قبل ما نجيب منيو المكان الجديد — عشان ميبانش منيو مكان تاني.
    setMsg('');
    setItems([]);
    setMenuFile(null);
    setSection('من غير قسم');
    setDirty(false);
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/owner/menu?place=${place}`, {cache: 'no-store'});
        const data = await res.json().catch(() => null);
        if (alive) setItems(Array.isArray(data?.items) ? data.items : []);
      } catch {
        if (alive) setMsg('تعذّر تحميل منيو المكان — جرّب تحديث الصفحة');
      }
    })();
    return () => { alive = false; };
  }, [place]);

  const sections = useMemo(() => Array.from(new Set(items.map((i) => i.section || 'من غير قسم'))), [items]);
  const bySection = (sec: string) => items.filter((i) => (i.section || 'من غير قسم') === sec);

  function update(idx: number, patch: Partial<Item>) { setDirty(true); setItems((arr) => arr.map((it, i) => i === idx ? {...it, ...patch} : it)); }
  function addItem() { setDirty(true); setItems((arr) => [...arr, {name: '', price: '', section: section === 'من غير قسم' ? '' : section}]); }
  function removeItem(idx: number) { setDirty(true); setItems((arr) => arr.filter((_, i) => i !== idx)); }
  function importRows(text: string) {
    const parsed = parseRows(text);
    if (!parsed.length) { setMsg('مفيش صفوف مفهومة في النص ده'); return; }
    const spread = parsed.map((p) => ({...p, section: p.section || (section === 'من غير قسم' ? '' : section)}));
    setItems((arr) => [...arr.filter((i) => i.name.trim()), ...spread]);
    setMsg(`اتضاف ${spread.length} صنف — راجعهم وبعدين احفظ`);
    setPaste('');
  }
  // منيو كامل: صورة واحدة أو PDF — بيترفع مرة واحدة وبيظهر في صفحة المكان.
  useEffect(() => {
    if (!place) return;
    let alive = true;
    fetch(`/api/owner/menu/file?place=${encodeURIComponent(place)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.url) setMenuFile({url: d.url, kind: d.kind === 'pdf' ? 'pdf' : 'image'}); })
      .catch(() => {});
    return () => { alive = false; };
  }, [place]);

  async function uploadMenuFile(file: File) {
    if (!place) return;
    setMenuBusy(true); setMsg('');
    try {
      const isPdf = file.type === 'application/pdf';
      const blob = isPdf ? file : await compressImage(file);
      const typed = new Blob([blob], {type: isPdf ? 'application/pdf' : 'image/jpeg'});
      const up = await uploadDirect(place, 'file', typed);
      if (!up.url) { setMsg(up.error || 'تعذّر رفع المنيو'); setMenuBusy(false); return; }
      const saved = await fetch('/api/owner/menu/file', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({place, url: up.url, kind: isPdf ? 'pdf' : 'image'})});
      const savedOut = await saved.json().catch(() => null);
      if (!saved.ok) { setMsg(savedOut?.error ? `${savedOut.error} (${saved.status})` : `تعذّر حفظ المنيو (${saved.status})`); setMenuBusy(false); return; }
      setMenuFile({url: up.url, kind: isPdf ? 'pdf' : 'image'});
      setMsg('المنيو الكامل اتحفظ — ظاهر في صفحة المكان');
    } catch { setMsg('تعذّر رفع المنيو'); }
    setMenuBusy(false);
  }

  async function clearMenuFile() {
    if (!place) return;
    setMenuBusy(true);
    try {
      const res = await fetch('/api/owner/menu/file', {method: 'DELETE', headers: {'content-type': 'application/json'}, body: JSON.stringify({place})});
      if (res.ok) { setMenuFile(null); setMsg('المنيو الكامل اتشال'); } else setMsg('تعذّر المسح');
    } catch { setMsg('تعذّر المسح'); }
    setMenuBusy(false);
  }

  async function uploadImage(idx: number, file: File) {
    if (!place) return;
    setUploading(idx); setMsg('');
    try {
      const blob = await compressImage(file);
      const typed = new Blob([blob], {type: 'image/jpeg'});
      const up = await uploadDirect(place, 'item', typed);
      if (!up.url) setMsg(up.error || 'تعذّر رفع الصورة');
      else { update(idx, {image: up.url}); setMsg('صورة الصنف اترفعت — دوس احفظ المنيو'); }
    } catch { setMsg('تعذّر رفع الصورة'); }
    setUploading(null);
  }

  async function save() {
    if (busy) return;
    setBusy(true); setMsg('');
    const clean = items.filter((i) => i.name.trim());
    try {
      const res = await fetch('/api/owner/menu', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({place, items: clean})});
      const data = await res.json().catch(() => null);
      if (!res.ok) { setMsg(data?.error ? `${data.error} (${res.status})` : `مش قادرين نحفظ (${res.status})`); }
      else { setDirty(false); setItems(clean); setMsg(`اتحفظ ${clean.length} صنف، وهيظهروا في صفحة المكان على طول`); }
    } catch { setMsg('مشكلة في الاتصال، حاول تاني'); }
    setBusy(false);
  }

  // سكيليتون بنفس شكل المحتوى الحقيقي (نفس العرض والمسافات) عشان الصفحة
  // متتحركش لحظة التحميل — الهيكل ثابت من أول لحظة.
  if (state === 'loading') return <div style={{marginTop: 20, display: 'grid', gap: 14, minHeight: 420}}>
    <div style={{display: 'flex', gap: 10, justifyContent: 'flex-start', flexWrap: 'wrap'}}>
      <div className="menu-skel" style={{width: 174, height: 46, borderRadius: 12}}/>
      <div className="menu-skel" style={{width: 124, height: 46, borderRadius: 12}}/>
      <div className="menu-skel" style={{width: 170, height: 46, borderRadius: 12}}/>
    </div>
    <div className="menu-skel" style={{height: 152, borderRadius: 16}}/>
    <div className="menu-skel" style={{height: 74, borderRadius: 16}}/>
    <div style={{display: 'grid', gap: 8}}>
      <div className="menu-skel" style={{height: 64, borderRadius: 14}}/>
      <div className="menu-skel" style={{height: 64, borderRadius: 14}}/>
      <div className="menu-skel" style={{height: 64, borderRadius: 14}}/>
    </div>
  </div>;
  if (state === 'auth') return <p style={{marginTop: 24}}>سجّل دخولك الأول. <a href="/account">الدخول</a></p>;
  if (state === 'error') return <div style={{marginTop: 24, display: 'grid', gap: 10, justifyItems: 'start'}}>
    <p style={{margin: 0}}>مش قادرين نحمّل بيانات المكان — يمكن النت قطع.</p>
    <button type="button" onClick={() => window.location.reload()} style={{background: '#8b3034', color: '#fff', border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer'}}>جرّب تاني</button>
  </div>;
  if (!places.length) return <p style={{marginTop: 24}}>مفيش أماكن على حسابك لسه. <a href="/owner">ضيف مكان من مساحة صاحب المكان</a>.</p>;

  return <div style={{display: 'grid', gap: 16, marginTop: 20}}>
    <div className="menu-editor-bar" style={{display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center'}}>
      <select value={place} onChange={(e) => setPlace(e.target.value)} style={{padding: '10px 12px', borderRadius: 10, border: '1.5px solid #eadfd7', fontFamily: 'inherit', fontSize: 14}}>
        {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <button type="button" onClick={addItem} style={{display: 'inline-flex', alignItems: 'center', gap: 6, background: '#fff', border: '1.5px solid #eadfd7', borderRadius: 10, padding: '10px 14px', fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer'}}><Plus size={16}/> صنف جديد</button>
      {dirty && <span style={{fontSize: 12, fontWeight: 800, color: '#8b3034', background: '#fdf1ee', padding: '6px 10px', borderRadius: 999}}>فيه تعديلات مش محفوظة</span>}
      <button type="button" onClick={() => void save()} disabled={busy} style={{display: 'inline-flex', alignItems: 'center', gap: 6, background: '#128c4a', color: '#fff', border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer'}}><Save size={16}/> {busy ? 'بنحفظ…' : 'احفظ المنيو'}</button>
    </div>
    {msg && <p style={{margin: 0, fontSize: 13, fontWeight: 700, color: msg.startsWith('اتحفظ') || msg.startsWith('اتضاف') ? '#1f7a4d' : '#8b3034'}}>{msg}</p>}

    <div style={{background: '#fff', border: '1.5px dashed #d8c4b8', borderRadius: 16, padding: 16, display: 'grid', gap: 10}}>
      <strong style={{fontSize: 14}}>منيو كامل بصورة أو PDF — رفعة واحدة</strong>
      <span style={{fontSize: 12.5, color: '#7d726b', lineHeight: 1.9}}>ارفع صورة المنيو المطبوع أو ملف PDF (لحد ٢٠ ميجا)، وهيظهر في صفحة المكان كامل تحت الأصناف.</span>
      {menuFile && (menuFile.kind === 'pdf'
        ? <div style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap'}}>
            <a href={menuFile.url} target="_blank" rel="noreferrer" style={{fontSize: 13, fontWeight: 800, color: '#8b3034'}}>المنيو المرفوع (PDF) — افتحه</a>
            <button type="button" onClick={() => void clearMenuFile()} style={{border: '1px solid #e3c9c6', background: '#fff', color: '#b3403f', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit'}}>امسح المنيو</button>
          </div>
        : <div style={{display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap'}}>
            <img src={menuFile.url} alt="المنيو المرفوع" style={{width: 120, borderRadius: 10, border: '1px solid #eee4df'}}/>
            <button type="button" onClick={() => void clearMenuFile()} style={{border: '1px solid #e3c9c6', background: '#fff', color: '#b3403f', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit'}}>امسح المنيو</button>
          </div>)}
      <div style={{display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center'}}>
        <label style={{border: '1.5px solid #d8c4b8', borderRadius: 10, padding: '9px 16px', fontSize: 13, fontWeight: 800, cursor: 'pointer', background: '#fffdfa'}}>
          {menuBusy ? 'بيرفع…' : menuFile ? 'غيّر المنيو' : 'ارفع المنيو الكامل'}
          <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadMenuFile(f); e.currentTarget.value = ''; }}/>
        </label>
        <span style={{fontSize: 11.5, color: '#a1978f'}}>JPG / PNG / PDF · لحد ٢٠ ميجا</span>
      </div>
    </div>
    <details style={{background: '#fff', border: '1px solid #ece3dc', borderRadius: 16, padding: 14}}>
      <summary style={{cursor: 'pointer', fontSize: 14, fontWeight: 800, listStyle: 'none'}}><ClipboardPaste size={15}/> استيراد من إكسل أو أي ملف (اضغط)</summary>
      <div style={{display: 'grid', gap: 10, marginTop: 10}}>
      <p style={{margin: 0, fontSize: 12.5, color: '#7d726b', lineHeight: 1.9}}>انسخ من إكسل والصق هنا، أو حمّل ملف CSV. الأعمدة بالترتيب: <b>القسم، الصنف، السعر، الوصف</b> (الوصف اختياري).</p>
      <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={5} placeholder={'مشويات\tفراخ على الفحم\t195\tمع أرز و خضار\nمشاريب\tشاي\t15'} style={{width: '100%', borderRadius: 10, border: '1.5px solid #eadfd7', padding: 10, fontFamily: 'inherit', fontSize: 13}}/>
      <div style={{display: 'flex', gap: 8, flexWrap: 'wrap'}}>
        <button type="button" onClick={() => importRows(paste)} disabled={!paste.trim()} style={{border: '1.5px solid #8b3034', color: '#8b3034', background: '#fff', borderRadius: 10, padding: '9px 14px', fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer'}}>ضيف اللي في النص</button>
        <label style={{display: 'inline-flex', alignItems: 'center', gap: 6, border: '1.5px solid #eadfd7', borderRadius: 10, padding: '9px 14px', fontWeight: 800, fontSize: 13, cursor: 'pointer'}}>
          <Upload size={15}/> ملف CSV
          <input type="file" accept=".csv,.tsv,.txt" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            const text = (await f.text()).replace(/^\uFEFF/, '');
            importRows(text);
            e.currentTarget.value = '';
          }}/>
        </label>
      </div>
      </div>
    </details>

    <div style={{display: 'flex', gap: 6, flexWrap: 'wrap', maxWidth: '100%'}}>
      {['من غير قسم', ...sections.filter((s) => s !== 'من غير قسم')].map((sec) => (
        <button key={sec} type="button" onClick={() => setSection(sec)} style={{border: '1.5px solid ' + (section === sec ? '#8b3034' : '#eadfd7'), background: section === sec ? '#8b3034' : '#fff', color: section === sec ? '#fff' : '#6b5a52', borderRadius: 999, padding: '7px 13px', fontWeight: 800, fontSize: 12, fontFamily: 'inherit', cursor: 'pointer'}}>{sec}</button>
      ))}
    </div>

    {sections.length === 0 && <div style={{background: '#fff', border: '1px dashed #e0d3c9', borderRadius: 16, padding: 18, textAlign: 'center', display: 'grid', gap: 6}}>
      <strong style={{fontSize: 14}}>لسه مفيش أصناف في {places.find((p) => p.id === place)?.name || 'المكان'}</strong>
      <span style={{fontSize: 12.5, color: '#7d726b'}}>دوس «صنف جديد» وتكتب الاسم والسعر والقسم، أو افتح «استيراد من إكسل» وتلزق القايمة كلها مرة واحدة.</span>
    </div>}
    {sections.map((sec) => bySection(sec).length > 0 && <div key={sec} style={{background: '#fff', border: '1px solid #ece3dc', borderRadius: 16, padding: 12, display: 'grid', gap: 8}}>
      <strong style={{fontSize: 13, color: '#8b3034'}}>{sec} · {bySection(sec).length} صنف</strong>
      {items.map((it, idx) => ((it.section || 'من غير قسم') === sec) && <div key={idx} className="menu-item-row" style={{display: 'grid', gridTemplateColumns: '1.4fr .6fr .8fr 40px auto', gap: 6, alignItems: 'center'}}>
        <input value={it.name} onChange={(e) => update(idx, {name: e.target.value})} placeholder="اسم الصنف" style={{padding: '8px 10px', borderRadius: 8, border: '1px solid #eadfd7', fontFamily: 'inherit', fontSize: 13}}/>
        <input value={it.price} onChange={(e) => update(idx, {price: e.target.value})} placeholder="السعر" style={{padding: '8px 10px', borderRadius: 8, border: '1px solid #eadfd7', fontFamily: 'inherit', fontSize: 13}}/>
        <input value={it.section || ''} onChange={(e) => update(idx, {section: e.target.value})} placeholder="القسم" style={{padding: '8px 10px', borderRadius: 8, border: '1px solid #eadfd7', fontFamily: 'inherit', fontSize: 13}}/>
        <div style={{position: 'relative', width: 40, height: 40, flex: 'none'}}>
        {it.image ? <button type="button" onClick={() => update(idx, {image: ''})} aria-label="امسح صورة الصنف" className="menu-img-clear" style={{position: 'absolute', top: -7, insetInlineStart: -7, zIndex: 2}}>×</button> : null}
        <label title={it.image ? 'غيّر صورة الصنف' : 'أضف صورة الصنف'} style={{display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 10, border: '1.5px dashed #d8c4b8', background: '#fffdfa', cursor: 'pointer', overflow: 'hidden', flex: 'none'}}>
          {uploading === idx ? <span style={{fontSize: 10, color: '#8b3034'}}>…</span> : it.image ? <img src={it.image} alt="" width={40} height={40} style={{objectFit: 'cover'}}/> : <ImagePlus size={16} color="#a43d3f"/>}
          <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadImage(idx, f); e.currentTarget.value = ''; }}/>
        </label>
        </div>
        <button type="button" onClick={() => removeItem(idx)} aria-label="حذف" style={{border: 0, background: 'none', color: '#b3403f', cursor: 'pointer'}}><Trash2 size={16}/></button>
      </div>)}
    </div>)}
  </div>;
}
