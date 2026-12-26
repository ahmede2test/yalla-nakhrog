'use client';
import {useEffect,useState} from 'react';
import {ArrowUp} from 'lucide-react';

// Floating back-to-top (as in the reference), appears after scrolling.
// Hidden on the immersive account split layout via CSS like the footer.
export default function BackToTop(){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  const update=()=>setVisible(window.scrollY>600);
  update();
  window.addEventListener('scroll',update,{passive:true});
  return ()=>window.removeEventListener('scroll',update);
 },[]);
 function toTop(){
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({top:0,behavior:reduce?'auto':'smooth'});
 }
 return <button type="button" className={visible?'back-to-top is-visible':'back-to-top'} onClick={toTop} aria-label="العودة للأعلى" aria-hidden={!visible} tabIndex={visible?0:-1}>
  <ArrowUp size={20}/>
 </button>;
}
