'use client';
import {useEffect,useRef,useState} from 'react';
import {Check,Share2} from 'lucide-react';

// Real share action for a place page: native share sheet where available,
// otherwise copy the page link with visible confirmation. Never a dead button.
export default function ShareButton({name}:{name:string}){
 const [copied,setCopied]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);
 async function share(){
  const url=window.location.href;
  const payload={title:`يلا نخرج — ${name}`,text:`شوف «${name}» على يلا نخرج`,url};
  if(navigator.share){
   try{await navigator.share(payload);return}catch{return /* user dismissed the sheet */}
  }
  try{
   await navigator.clipboard.writeText(url);
   setCopied(true);
   if(timer.current)clearTimeout(timer.current);
   timer.current=setTimeout(()=>setCopied(false),2200);
  }catch{/* clipboard unavailable (permissions/insecure context): button simply does nothing harmful */}
 }
 return <button type="button" className="pd-share-btn" onClick={()=>void share()} aria-live="polite">
  {copied?<Check size={17}/>:<Share2 size={17}/>} {copied?'تم نسخ الرابط':'مشاركة'}
 </button>;
}
