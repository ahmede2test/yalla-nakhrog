'use client';
import {createClient,isAuthError,type SupabaseClient} from '@supabase/supabase-js';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {Eye,EyeOff} from 'lucide-react';
type Props={enabled:boolean;supabaseUrl:string;publishableKey:string};
function recoveryError(error:unknown){
 if(isAuthError(error)){
  if(error.code==='same_password')return 'اختار كلمة سر جديدة مختلفة عن كلمة السر الحالية.';
  if(error.code==='weak_password')return 'كلمة السر غير مقبولة. اختار كلمة أطول وأكثر قوة وحاول تاني.';
  if(error.code==='session_not_found'||error.code==='session_expired'||error.code==='refresh_token_not_found')return 'جلسة الاستعادة انتهت. اطلب رابطًا جديدًا من صفحة الحساب.';
  if(error.status===429)return 'محاولات كثيرة. استنى شوية وحاول تاني.';
 }
 return 'تعذّر تغيير كلمة السر حاليًا. حاول تاني، ولو استمرت المشكلة اطلب المساعدة.';
}
export default function AccountRecovery({enabled,supabaseUrl,publishableKey}:Props){
 const clientRef=useRef<SupabaseClient|null>(null);const initRef=useRef<Promise<boolean>|null>(null);const tokenRef=useRef('');
 const [status,setStatus]=useState<'loading'|'ready'|'invalid'|'done'>(enabled?'loading':'invalid');const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[showPassword,setShowPassword]=useState(false),[showConfirm,setShowConfirm]=useState(false);
 useEffect(()=>{if(!enabled){if(window.location.hash)window.history.replaceState(null,'',window.location.pathname+window.location.search);return}let live=true;
  if(!initRef.current){const fragment=new URLSearchParams(window.location.hash.slice(1));const isRecovery=fragment.get('type')==='recovery'&&!!fragment.get('access_token')&&!!fragment.get('refresh_token');
   if(!isRecovery){window.history.replaceState(null,'',window.location.pathname+window.location.search);initRef.current=Promise.resolve(false)}else{
    const client=createClient(supabaseUrl,publishableKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:true,flowType:'implicit'}});clientRef.current=client;
    initRef.current=client.auth.getSession().then(({data,error})=>{if(!error&&data.session){tokenRef.current=data.session.access_token;return true}return false}).catch(()=>false).finally(()=>window.history.replaceState(null,'',window.location.pathname+window.location.search));
   }}
  void initRef.current.then(ok=>{if(live)setStatus(ok?'ready':'invalid')});return()=>{live=false};
 },[enabled,supabaseUrl,publishableKey]);
 async function submit(event:React.FormEvent){event.preventDefault();if(busy||!clientRef.current)return;setError('');if(password!==confirm){setError('كلمتا السر غير متطابقتين.');return}setBusy(true);try{const {error}=await clientRef.current.auth.updateUser({password});if(error)throw error;if(tokenRef.current){try{await fetch('/api/account/pw-marker',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({accessToken:tokenRef.current})})}catch{}}setPassword('');setConfirm('');setStatus('done');await clientRef.current.auth.signOut({scope:'local'}).catch(()=>{});clientRef.current=null}catch(error){setError(recoveryError(error))}finally{setBusy(false)}}
 return <main className="account-page account-page-split"><div className="account-wrap account-wrap-split"><div className="account-hero" aria-hidden="true"><img src="/images/hero-local-800.webp" alt=""/><span className="account-hero-chip">شبين الكوم • المنوفية</span></div><section className="account-card account-card-split"><span className="account-eyebrow">حساب يلا نخرج</span><h2>كلمة سر جديدة</h2><p>اختار كلمة سر جديدة مختلفة عن كلمات السر في خدماتك التانية.</p>{status==='loading'?<div className="account-checking" aria-busy="true"><p role="status" className="yn-sr-only">بنحقق من الرابط…</p><div className="yn-skel yn-skel-field"/><div className="yn-skel yn-skel-field"/><div className="yn-skel yn-skel-button"/></div>:status==='invalid'?<><p role="status">{enabled?'الرابط غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا من صفحة الدخول.':'استعادة كلمة السر غير مفعّلة حاليًا.'}</p><Link href="/account">العودة لصفحة الحساب</Link></>:status==='done'?<><p role="status">تم تغيير كلمة السر. تقدر تسجّل دخولك بالكلمة الجديدة.</p><Link href="/account">تسجيل الدخول</Link></>:<form onSubmit={submit}><label>كلمة السر الجديدة<div className="account-input"><input type={showPassword?'text':'password'} autoComplete="new-password" minLength={12} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy} required/><button className="account-eye" type="button" aria-label={showPassword?'إخفاء كلمة السر':'إظهار كلمة السر'} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label><label>تأكيد كلمة السر الجديدة<div className="account-input"><input type={showConfirm?'text':'password'} autoComplete="new-password" minLength={12} maxLength={72} value={confirm} onChange={e=>setConfirm(e.target.value)} disabled={busy} required/><button className="account-eye" type="button" aria-label={showConfirm?'إخفاء كلمة السر':'إظهار كلمة السر'} onClick={()=>setShowConfirm(v=>!v)}>{showConfirm?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label><button className="account-submit" type="submit" disabled={busy}>{busy?'لحظة واحدة…':'تغيير كلمة السر'}</button>{error&&<p role="alert">{error}</p>}</form>}</section></div></main>
}
