'use client';
import {useEffect} from 'react';

// Progressive scroll-reveal: tags cards with .rv-init (hidden, slightly
// lowered) once on mount, then fades them in as they enter the viewport.
// Without JS — or with reduced-motion — everything simply stays visible.
export default function ScrollReveal(){
 useEffect(()=>{
  const els = Array.from(document.querySelectorAll<HTMLElement>('.pd-card,.sug-card,.reviewed-card'));
  if(els.length === 0) return;
  if(!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  els.forEach((el) => el.classList.add('rv-init'));
  const io = new IntersectionObserver((entries) => {
    for(const entry of entries){
      if(entry.isIntersecting){
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    }
  }, {threshold: 0.06, rootMargin: '0px 0px -32px 0px'});
  els.forEach((el) => io.observe(el));
  // Safety net: never leave a card hidden if observation never fires.
  const t = setTimeout(() => els.forEach((el) => el.classList.add('is-in')), 1800);
  return () => { io.disconnect(); clearTimeout(t); };
 },[]);
 return null;
}
