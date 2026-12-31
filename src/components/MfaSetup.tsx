'use client';
import {useEffect,useState} from 'react';
import {ShieldCheck,Smartphone,KeyRound,Check} from 'lucide-react';

// تطبيقات المصادقة — الروابط بتتغيّر حسب نوع تليفون الزائر.
const APPS=[
 {name:'Google Authenticator',android:'https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2',ios:'https://apps.apple.com/app/google-authenticator/id388497605'},
 {name:'Microsoft Authenticator',android:'https://play.google.com/store/apps/details?id=com.azure.authenticator',ios:'https://apps.apple.com/app/microsoft-authenticator/id983156458'},
];

function deviceOS(){
 if(typeof navigator==='undefined')return 'other';
 const ua=navigator.userAgent||'';
 if(/android/i.test(ua))return 'android';
 if(/iphone|ipad|ipod/i.test(ua))return 'ios';
 return 'other';
}

type Status={factors:{id:string;status:string}[];currentLevel?:string;nextLevel?:string};

export default function MfaSetup(){
 const [status,setStatus]=useState<Status|null>(null);
 const [busy,setBusy]=useState(false);
 const [err,setErr]=useState('');
 const [done,setDone]=useState(false);
 const [enrol,setEnrol]=useState<{factorId:string;secret:string;qrCode:string}|null>(null);
 const [code,setCode]=useState('');
 const os=deviceOS();

 useEffect(()=>{
  let alive=true;
  fetch('/api/account/mfa',{cache:'no-store'}).then(r=>r.ok?r.json():null)
   .then((d:Status|null)=>{if(alive&&d)setStatus(d)}).catch(()=>{});
  return ()=>{alive=false};
 },[]);

 async function start(){
  setBusy(true);setErr('');
  try{
   const res=await fetch('/api/account/mfa/enroll',{method:'POST',cache:'no-store'});
   const data=await res.json().catch(()=>null);
   if(!res.ok||!data?.qrCode){setErr(data?.error||'تعذّر بدء التفعيل');return}
   setEnrol({factorId:data.factorId,secret:data.secret,qrCode:data.qrCode});
  }catch{setErr('مفيش اتصال')}finally{setBusy(false)}
 }

 async function confirm(){
  if(!enrol)return;
  setBusy(true);setErr('');
  try{
   const res=await fetch('/api/account/mfa/verify',{method:'POST',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({code:code.trim(),factorId:enrol.factorId})});
   const data=await res.json().catch(()=>null);
   if(!res.ok){setErr(data?.error||'الكود غير صحيح');return}
   setDone(true);setEnrol(null);setCode('');
   setStatus(s=>s?{...s,factors:[...s.factors,{id:enrol.factorId,status:'verified'}]}:s);
  }catch{setErr('مفيش اتصال')}finally{setBusy(false)}
 }

 const verified=(status?.factors??[]).some(f=>f.status==='verified')||done;

 return <div className="mfa-box">
  <div className="account-password-head">
   <ShieldCheck size={20}/>
   <div><strong>التحقق بخطوتين</strong>
    <p>{verified?'مفعّل على حسابك. كل دخول هيتطلب كود من تطبيق المصادقة على تليفونك.':'حماية أقوى لحسابك: كود متغيّر كل ٣٠ ثانية من تطبيق على تليفونك.'}</p>
   </div>
   {!verified&&!enrol&&<button className="account-secondary-btn" type="button" disabled={busy} onClick={start}>{busy?'لحظة…':'فعّل التحقق بخطوتين'}</button>}
  </div>

  {verified&&<p className="mfa-done"><Check size={16}/> التحقق بخطوتين شغال على حسابك.</p>}

  {enrol&&<div className="mfa-steps">
   <ol className="mfa-list">
    <li><Smartphone size={17}/> نزّل تطبيق مصادقة على تليفونك (امسح الباركود ده بكاميرا التليفون):
     <span className="mfa-apps">{APPS.map(a=>{const href=os==='ios'?a.ios:os==='android'?a.android:'';return href
      ?<a key={a.name} className="mfa-app" href={href} target="_blank" rel="noopener noreferrer">{a.name} · {os==='ios'?'App Store':'Google Play'}</a>
      :<a key={a.name} className="mfa-app" href={a.android} target="_blank" rel="noopener noreferrer">{a.name} · Android</a>})}</span>
     {os==='other'&&<span className="mfa-note">لو معاك آيفون، دوّر على نفس التطبيق في App Store.</span>}
    </li>
    <li><KeyRound size={17}/> افتح التطبيق وامسح الباركود ده بكاميرا التليفون.</li>
   </ol>
   <div className="mfa-download">
    <img src={os==='ios'?'/mfa/app-ios.png':'/mfa/app-android.png'} alt="باركود تحميل تطبيق المصادقة" width={132} height={132}/>
    <div className="mfa-download-links"><span>باركود تحميل التطبيق</span><a href={os==='ios'?APPS[0].ios:APPS[0].android} target="_blank" rel="noopener noreferrer">{os==='ios'?'App Store':'Google Play'}</a></div>
   </div>
   <img className="mfa-qr" src={enrol.qrCode} alt="باركود تفعيل التحقق بخطوتين" width={190} height={190}/>
   <p className="mfa-secret">مش عارف تمسح؟ اكتب الكود ده في التطبيق يدويًا: <b dir="ltr">{enrol.secret}</b></p>
   <label className="mfa-code">اكتب الكود اللي ظهر في التطبيق
    <input type="text" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} placeholder="123456" disabled={busy}/>
   </label>
   <button className="account-submit" type="button" disabled={busy||code.length!==6} onClick={confirm}>{busy?'بيتحقق…':'تأكيد التفعيل'}</button>
  </div>}

  {err&&<p className="mfa-err" role="alert">{err}</p>}
 </div>;
}
