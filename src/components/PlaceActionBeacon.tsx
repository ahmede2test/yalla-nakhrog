'use client';
import {useEffect, useRef} from 'react';

// PR #70 analytics beacon: records one page view for the place, then
// delegates clicks on any element tagged data-place-event (call,
// directions, chat open) so server-rendered anchors can be counted
// without turning the detail page into a client component. Best-effort
// and silent on failure — analytics never break the visit.
export default function PlaceActionBeacon({placeId}: {placeId: string}) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const fire = (kind: string) => {
      try {
        void fetch(`/api/places/${encodeURIComponent(placeId)}/event`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({kind}),
          keepalive: true,
        }).catch(() => {});
      } catch { /* analytics are best-effort */ }
    };
    fire('view');
    const onClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.('[data-place-event]') as HTMLElement | null;
      const kind = target?.dataset.placeEvent;
      if (kind) fire(kind);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [placeId]);
  return null;
}
