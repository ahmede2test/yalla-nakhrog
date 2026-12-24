'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {validNewPassword} from '@/lib/new-password.cjs';

type Props={onSessionEnded:(message:string)=>void;onLogout:()=>Promise<void>;logoutBusy:boolean};
// Local fixture UI only; it is not a production first-login gate or real CAPTCHA.
export default function LocalPasswordGate({onSessionEnded,onLogout,logoutBusy}:Props){
 const [gate,setGate]=useState<'checking'|'required'|'open'|'failed'>('checking'),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false);
 const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[confirm,setConfirm]=useState(''),[captchaOne,setCaptchaOne]=useState(''),[captchaTwo,setCaptchaTwo]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{const controller=new AbortController();setGate('checking');
  fetch('/api/account/local-password-change',{cache:'no-store',signal:controller.signal}).then(async response=>{
   if(!response.ok)throw Error('gate unavailable');const data=await response.json();
   if(typeof data.mustChange!=='boolean')throw Error('invalid gate');setGate(data.mustChange?'required':'open');
  }).catch(()=>{if(!controller.signal.aborted)setGate('failed')});return()=>controller.abort();
 },[retry]);
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();setNotice('');
  if(!validNewPassword(next)){setNotice('كلمة السر الجديدة لازم تكون ١٢ حرفًا على الأقل وبحد أقصى ٧٢ بايت.');return}
  if(next!==confirm){setNotice('كلمتا السر الجديدتان غير متطابقتين.');return}
  if(next===current){setNotice('اختار كلمة سر جديدة مختلفة.');return}
  if(!captchaOne||!captchaTwo||captchaOne===captchaTwo){setNotice('أدخل رمزي اختبار مختلفين.');return}
  setBusy(true);
  try{
   const response=await fetch('/api/account/local-password-change',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentPassword:current,newPassword:next,captchaTokens:[captchaOne,captchaTwo]})});
   const data=await response.json();
   if(response.ok){onSessionEnded('تم التغيير في الاختبار المحلي فقط. سجّل الدخول من جديد.');return}
   if(data.code==='CHANGE_UNCONFIRMED'){onSessionEnded('تعذّر التأكد من التغيير. لا تكرر المحاولة؛ تواصل مع المسؤول.');return}
   if(data.code==='NOT_AUTHENTICATED'){onSessionEnded('انتهت جلسة الاختبار. سجّل الدخول من جديد.');return}
   setNotice(data.code==='CURRENT_PASSWORD_INVALID'?'تعذّر التحقق من كلمة السر الحالية.':data.code==='INVALID_PASSWORD'?'كلمة السر الجديدة غير صالحة.':'تعذّرت العملية التجريبية.');
  }catch{
   // The request may have committed before the connection failed: never retry
   // automatically or claim that the old password is still active.
   onSessionEnded('تعذّر التأكد من التغيير. لا تكرر المحاولة؛ تواصل مع المسؤول.');
  }finally{setCurrent('');setNext('');setConfirm('');setCaptchaOne('');setCaptchaTwo('');setBusy(false)}
 }
 return <div className="local-password-gate">
  <span className="account-eyebrow">اختبار محلي فقط</span><h2>حالة كلمة السر</h2>
  <p>هذه واجهة لبيانات وهمية على جهاز الاختبار، وليست حماية إنتاجية. لا تدخل كلمة سر حقيقية.</p>
  {gate==='checking'&&<p role="status">جارٍ التحقق من حالة الاختبار…</p>}
  {gate==='failed'&&<><p role="alert">تعذّر التحقق من الحالة؛ الوصول للمساحة مخفي في هذا الاختبار.</p><button type="button" className="account-submit" onClick={()=>setRetry(value=>value+1)}>إعادة التحقق</button></>}
  {gate==='open'&&<p>لا يلزم تغيير كلمة السر في الاختبار المحلي؛ الوصول لمساحة المالك لم يُربط بعد.</p>}
  {gate==='required'&&<><p>يجب تغيير كلمة السر التجريبية قبل متابعة هذا الاختبار.</p><form onSubmit={submit}>
   <label>كلمة السر الحالية<input type="password" autoComplete="current-password" required maxLength={128} value={current} onChange={event=>setCurrent(event.target.value)} disabled={busy}/></label>
   <label>كلمة السر الجديدة<input type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={next} onChange={event=>setNext(event.target.value)} disabled={busy}/></label>
   <label>تأكيد كلمة السر الجديدة<input type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={confirm} onChange={event=>setConfirm(event.target.value)} disabled={busy}/></label>
   <label>رمز الاختبار الأول<input type="text" autoComplete="off" required maxLength={2048} value={captchaOne} onChange={event=>setCaptchaOne(event.target.value)} disabled={busy}/></label>
   <label>رمز الاختبار الثاني<input type="text" autoComplete="off" required maxLength={2048} value={captchaTwo} onChange={event=>setCaptchaTwo(event.target.value)} disabled={busy}/></label>
   <p>الرمزان للمحاكاة فقط؛ لم تُنفذ CAPTCHA حقيقية هنا.</p>
   <button className="account-submit" type="submit" disabled={busy}>{busy?'لحظة واحدة…':'تغيير كلمة السر التجريبية'}</button>
  </form></>}
  <p role="status" aria-live="polite">{notice}</p>
  <button className="account-submit" type="button" disabled={busy||logoutBusy} onClick={()=>void onLogout()}>تسجيل الخروج</button>
 </div>;
}
