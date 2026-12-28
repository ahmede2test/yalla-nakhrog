'use client';
import {useEffect,useRef,useState} from 'react';
import {Check,Share2} from 'lucide-react';
import {copyText} from '@/lib/clipboard';

// Real share action for a place page: native share sheet where available,
// otherwise copy the page link with visible confirmation. Never a dead button.
export default function ShareButton({name}:{name:string}){
 const [copied,setCopied]=useState(false);const [failed,setFailed]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);
 async function share(){
  const url=window.location.href;
  const payload={title:`يلا نخرج — ${name}`,text:`شوف «${name}» على يلا نخرج`,url};
  if(navigator.share){
   try{await navigator.share(payload);return}catch{/* sheet failed or was dismissed: fall through to copy */}
  }
  if(await copyText(url)){
   setCopied(true);setFailed(false);
   if(timer.current)clearTimeout(timer.current);
   timer.current=setTimeout(()=>setCopied(false),2200);
  }else{
   setFailed(true);
   if(timer.current)clearTimeout(timer.current);
   timer.current=setTimeout(()=>setFailed(false),2600);
  }
 }
 return <button type="button" className="pd-share-btn" onClick={()=>void share()} aria-live="polite">
  {copied?<Check size={17}/>:<Share2 size={17}/>} {copied?'تم نسخ الرابط':failed?'تعذّر نسخ الرابط':'مشاركة'}
 </button>;
}
