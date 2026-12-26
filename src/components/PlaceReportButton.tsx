'use client';
import {useState} from 'react';
import {Flag, X} from 'lucide-react';

const REASONS = ['بيانات غير صحيحة', 'المكان مغلق نهائيًا', 'صور أو وصف مضلل', 'أخرى'] as const;

export default function PlaceReportButton({placeId, placeName}: {placeId: string; placeName: string}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const res = await fetch(`/api/places/${placeId}/report`, {
        method: 'POST', cache: 'no-store',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({reason, note: note.trim()}),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof body?.error === 'string' ? body.error : 'تعذّر إرسال البلاغ');
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إرسال البلاغ');
    } finally { setBusy(false); }
  }

  return <>
    <button type="button" className="pd-report-btn" onClick={() => {setOpen(true); setDone(false); setError('');}}>
      <Flag size={16}/> إبلاغ
    </button>
    {open && <div className="modal-backdrop" onClick={() => setOpen(false)}>
      <div className="modal pd-report-modal" role="dialog" aria-modal="true" aria-label={`الإبلاغ عن ${placeName}`} onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" aria-label="إغلاق" onClick={() => setOpen(false)}><X size={20}/></button>
        {done ? <>
          <h2>تم استلام بلاغك ✅</h2>
          <p>شكرًا! فريق المراجعة هيبص على «{placeName}» ويتأكد من البيانات.</p>
          <button className="modal-ok" onClick={() => setOpen(false)}>تمام</button>
        </> : <form onSubmit={submit}>
          <h2>إبلاغ عن «{placeName}»</h2>
          <p className="pd-muted">لو البيانات غلط أو الصور مضللة، بلّغنا وهنراجعها.</p>
          <label>سبب البلاغ
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label>تفاصيل إضافية (اختياري)
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} placeholder="احكيلنا إيه الغلط بالظبط…"/>
          </label>
          {error && <p role="alert" className="pd-review-err">{error}</p>}
          <button type="submit" className="modal-ok" disabled={busy}>{busy ? 'بنبعت…​' : 'ابعت البلاغ'}</button>
        </form>}
      </div>
    </div>}
  </>;
}
