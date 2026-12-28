'use client';
import {useEffect,useState} from 'react';
import {Download,Share,X} from 'lucide-react';

type BeforeInstallPromptEvent = Event & {
 prompt: () => Promise<void>;
 userChoice: Promise<{outcome: 'accepted'|'dismissed'}>;
};

// Tasteful PWA install hint: Android gets the native install prompt via
// beforeinstallprompt; iOS (no prompt API) gets a chip that opens the
// exact "Add to Home Screen" steps. Never shows when already installed
// (standalone) or after the visitor dismissed it this session.
export default function InstallHint(){
 const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
 const [ios, setIos] = useState(false);
 const [steps, setSteps] = useState(false);
 const [ready, setReady] = useState(false);

 useEffect(() => {
  const readyTimer = setTimeout(() => setReady(true), 5000);
  const nav = navigator as Navigator & {standalone?: boolean};
  if(window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true) return;
  try { if(sessionStorage.getItem('yn-install-dismissed')) return; } catch { /* storage unavailable */ }
  const onBip = (e: Event) => { e.preventDefault(); setDeferred(e as BeforeInstallPromptEvent); };
  window.addEventListener('beforeinstallprompt', onBip);
  if(/iphone|ipad|ipod/i.test(navigator.userAgent)) setIos(true);
  return () => { clearTimeout(readyTimer); window.removeEventListener('beforeinstallprompt', onBip); };
 },[]);

 function dismiss(){
  setDeferred(null);
  setIos(false);
  setSteps(false);
  try { sessionStorage.setItem('yn-install-dismissed', '1'); } catch { /* storage unavailable */ }
 }

 async function install(){
  if(deferred){
   await deferred.prompt().catch(() => {});
   setDeferred(null);
   return;
  }
  setSteps(true);
 }

 if(!ready || (!deferred && !ios)) return null;

 return <>
  <div className="install-hint" role="region" aria-label="تثبيت تطبيق يلا نخرج">
   <span className="install-hint-icon" aria-hidden="true"><Download size={20}/></span>
   <span className="install-hint-text"><strong>يلا نخرج على جهازك</strong><small>ثبّت التطبيق وافتح خروجات شبين الكوم بسرعة من الشاشة الرئيسية</small></span>
   <button type="button" className="install-hint-btn" onClick={()=>void install()}>{deferred ? 'ثبّت التطبيق' : 'طريقة التثبيت'}</button>
   <button type="button" className="install-hint-close" onClick={dismiss} aria-label="إغلاق"><X size={17}/></button>
  </div>
  {steps && <div className="install-modal" role="dialog" aria-modal="true" aria-label="طريقة التثبيت على آيفون" onClick={()=>setSteps(false)}>
   <div className="install-modal-card" onClick={(e)=>e.stopPropagation()}>
    <h3>التثبيت على آيفون</h3>
    <ol>
     <li>افتح الموقع في متصفح سفاري ودوس زرار <strong>المشاركة</strong> <Share size={16}/> من تحت.</li>
     <li>اختار <strong>«إضافة إلى الشاشة الرئيسية»</strong>.</li>
     <li>دوس <strong>«إضافة»</strong> — هتظهر أيقونة يلا نخرج على شاشتك وتفتح كتطبيق كامل.</li>
    </ol>
    <button type="button" className="install-hint-btn" onClick={()=>setSteps(false)}>تمام</button>
   </div>
  </div>}
 </>;
}
