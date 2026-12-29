'use client';
import {useEffect} from 'react';
import {toast} from './Toast';

// يسجّل سيرفس وركر الأوفلاين، وكمان بيتأكد إن كل جهاز (ويب أو أبلبكيشن مثبّت)
// شغّال على آخر نسخة: بيسأل المتصفح عن تحديث عند كل فتحة وعند الرجوع للتاب،
// ولو لقى نسخة جديدة بيطلع إشعار فيه زرار «تحديث» — من غير reload تلقائي
// عشان مفيش فورم بيتمسح تحت إيد صاحب المكان وهو بيكتب.
export default function ServiceWorkerRegistration(){
 useEffect(()=>{
  if(!('serviceWorker' in navigator))return;
  const hadController=Boolean(navigator.serviceWorker.controller);
  let prompted=false;
  const onControllerChange=()=>{
   if(!hadController||prompted)return;
   prompted=true;
   toast('نزّلنا نسخة جديدة من الموقع. اضغط «تحديث» عشان تشوفها.','info',{label:'تحديث',onClick:()=>window.location.reload()});
  };
  const checkUpdate=()=>{void navigator.serviceWorker.getRegistration().then(reg=>reg?.update()).catch(()=>{})};
  const onVisible=()=>{if(document.visibilityState==='visible')checkUpdate()};
  navigator.serviceWorker.addEventListener('controllerchange',onControllerChange);
  navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(reg=>{void reg.update().catch(()=>{});setTimeout(()=>{try{reg.active?.postMessage({type:'precache'})}catch{}},2500)}).catch(()=>{});
  document.addEventListener('visibilitychange',onVisible);
  window.addEventListener('focus',checkUpdate);
  return ()=>{
   navigator.serviceWorker.removeEventListener('controllerchange',onControllerChange);
   document.removeEventListener('visibilitychange',onVisible);
   window.removeEventListener('focus',checkUpdate);
  };
 },[]);
 return null;
}
