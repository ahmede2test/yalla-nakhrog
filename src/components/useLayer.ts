'use client';
import { useEffect, type RefObject } from 'react';
/** Locks scrolling, moves focus into the layer, traps keyboard navigation and restores focus. */
export function useLayer(active:boolean, ref:RefObject<HTMLElement | null>, close:()=>void) {
 useEffect(()=>{
  if(!active)return;
  const previous=document.activeElement as HTMLElement|null;
  const oldOverflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  const focusable=()=>Array.from(ref.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),summary,[tabindex]:not([tabindex="-1"])')||[]).filter(el=>{const closed=el.closest('details:not([open])');return el.getClientRects().length>0&&(!closed||el.tagName==='SUMMARY');});
  const timer=window.setTimeout(()=>focusable()[0]?.focus(),0);
  function keydown(e:KeyboardEvent){
   if(e.key==='Escape'){e.preventDefault();close();return;}
   if(e.key!=='Tab')return;
   const items=focusable();if(!items.length){e.preventDefault();ref.current?.focus();return;}
   const first=items[0],last=items[items.length-1];
   if(e.shiftKey&&(document.activeElement===first||!ref.current?.contains(document.activeElement))){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
  document.addEventListener('keydown',keydown);
  return()=>{window.clearTimeout(timer);document.removeEventListener('keydown',keydown);document.body.style.overflow=oldOverflow;previous?.focus();};
 // The callback is held in a ref by callers to avoid resetting focus on render.
 },[active,ref,close]);
}
