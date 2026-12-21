'use client';
import { useEffect, useRef, useState } from 'react';

/** Keep the selected category in its own scroller, without moving the page. */
export function useScrollableTabs(selected: string) {
 const ref = useRef<HTMLDivElement>(null);
 const [hint, setHint] = useState<'left' | 'right' | null>(null);
 useEffect(() => {
  const row = ref.current;
  if (!row) return;
  const update = () => {
   const max = row.scrollWidth - row.clientWidth;
   setHint(max <= 1 ? null : Math.abs(row.scrollLeft) < max - 2 ? 'left' : 'right');
  };
  const reveal = () => {
   const active = row.querySelector<HTMLElement>('[aria-pressed="true"]');
   if (active) {
    const outer = row.getBoundingClientRect(), inner = active.getBoundingClientRect();
    if (inner.left < outer.left + 38) row.scrollBy({left: inner.left - outer.left - 38, behavior:'auto'});
    else if (inner.right > outer.right - 38 && Math.abs(row.scrollLeft)>1) row.scrollBy({left: inner.right - outer.right + 38, behavior:'auto'});
   }
   update();
  };
  const observer = new ResizeObserver(reveal);
  observer.observe(row);
  row.addEventListener('scroll', update, {passive:true});
  reveal();
  return () => { observer.disconnect(); row.removeEventListener('scroll', update); };
 }, [selected]);
 return {ref, hint};
}
