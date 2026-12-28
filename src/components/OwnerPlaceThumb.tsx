'use client';
import {useEffect, useState} from 'react';
import {Coffee, Gamepad2, UtensilsCrossed} from 'lucide-react';

// First uploaded photo of the draft as the dashboard thumbnail;
// falls back to a category tile when the place has no photo yet.
export default function OwnerPlaceThumb({draftId, category}: {draftId: string; category: string}) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/drafts/${encodeURIComponent(draftId)}/images`, {cache: 'no-store'});
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        const first = Array.isArray(data?.images) ? data.images[0] : null;
        if (active && first?.id) setSrc(`/api/drafts/${encodeURIComponent(draftId)}/images/${encodeURIComponent(first.id)}`);
      } catch {
        /* no photo yet: category tile stays */
      }
    })();
    return () => { active = false; };
  }, [draftId]);
  if (src) return <img className="owner-place-thumb" src={src} alt="" loading="lazy" />;
  return (
    <span className={'owner-place-tile is-' + category} aria-hidden="true">
      {category === 'cafe' ? <Coffee size={24} /> : category === 'entertainment' ? <Gamepad2 size={24} /> : <UtensilsCrossed size={24} />}
    </span>
  );
}
