'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {MessageSquareText, Star} from 'lucide-react';
import type {PlaceReviewsData} from '@/lib/server/place-reviews';

function Stars({value, size = 17}: {value: number; size?: number}) {
  return <span className="pd-stars" aria-label={`${value} من ٥`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star key={n} size={size} fill={n <= Math.round(value) ? 'currentColor' : 'none'} aria-hidden="true"/>
    ))}
  </span>;
}

export default function PlaceReviews({placeId, data}: {placeId: string; data: PlaceReviewsData}) {
  const router = useRouter();
  const [author, setAuthor] = useState('');
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setNotice(''); setError('');
    if (!author.trim()) { setError('اكتب اسمك الأول.'); return; }
    if (!rating) { setError('اختار عدد النجوم الأول.'); return; }
    setBusy(true);
    try {
      const res = await fetch(`/api/places/${placeId}/reviews`, {
        method: 'POST', cache: 'no-store',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({author_name: author.trim(), rating, comment: comment.trim()}),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof body?.error === 'string' ? body.error : 'تعذّر حفظ التقييم');
      setAuthor(''); setRating(0); setComment('');
      setNotice('شكرًا! تقييمك اتنشر وباين تحت.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ التقييم');
    } finally { setBusy(false); }
  }

  return <section className="pd-card" id="pd-reviews" aria-label="تقييمات المكان">
    <h2 className="pd-card-title"><span>التقييمات</span><span className="pd-title-icon"><MessageSquareText size={20}/></span></h2>
    {data.count > 0 && data.average !== null ? (
      <div className="pd-reviews-summary">
        <Stars value={data.average} size={20}/>
        <strong>{data.average.toFixed(1).replace('.', '٫')}</strong>
        <span className="pd-muted">({data.count} تقييم)</span>
      </div>
    ) : <p className="pd-muted">لسه مفيش تقييمات للمكان ده — كن أول واحد يقيّمه.</p>}

    {data.reviews.length > 0 && <ul className="pd-reviews-list">
      {data.reviews.map((r) => (
        <li key={r.id} className="pd-review-item">
          <div className="pd-review-head">
            <strong>{r.author_name}</strong>
            <Stars value={r.rating} size={14}/>
            <time className="pd-muted" dateTime={r.created_at}>{new Date(r.created_at).toLocaleDateString('ar-EG')}</time>
          </div>
          {r.comment && <p>{r.comment}</p>}
        </li>
      ))}
    </ul>}

    <form className="pd-review-form" onSubmit={submit}>
      <h3>قيّم المكان ده</h3>
      <label>اسمك<input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={60} required placeholder="مثال: أحمد م."/></label>
      <div className="pd-rate-row" role="group" aria-label="عدد النجوم">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} className={n <= rating ? 'is-on' : ''} aria-pressed={rating === n}
            aria-label={`${n} نجوم`} onClick={() => setRating(n)}>
            <Star size={24} fill={n <= rating ? 'currentColor' : 'none'}/>
          </button>
        ))}
        <span className="pd-muted">{rating ? `${rating} من ٥` : ''}</span>
      </div>
      <label>تعليقك (اختياري)<textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} rows={3} placeholder="احكيلنا تجربتك في المكان…"/></label>
      <button type="submit" className="pd-call-btn" disabled={busy}>{busy ? 'بننشر…​' : 'انشر التقييم'}</button>
      {notice && <p role="status" className="pd-review-ok">{notice}</p>}
      {error && <p role="alert" className="pd-review-err">{error}</p>}
    </form>
  </section>;
}
