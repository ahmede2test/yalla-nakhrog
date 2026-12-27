'use client';
import {useCallback,useEffect,useState} from 'react';
import ConfirmDialog from './ConfirmDialog';
type MediaFile={name:string;mime:string}|null;
type MediaState={menu:MediaFile;video:MediaFile};
type Kind='menu'|'video';
const MENU_MIMES=['application/pdf','image/jpeg','image/png','image/webp'];
const VIDEO_MIMES=['video/mp4','video/webm'];
export default function OwnerPlaceFiles({draftId}:{draftId:string}){
 const [open,setOpen]=useState(false),[media,setMedia]=useState<MediaState>({menu:null,video:null}),[busy,setBusy]=useState(''),[loading,setLoading]=useState(false),[progress,setProgress]=useState(0),[message,setMessage]=useState('');
 const [pendingRemove,setPendingRemove]=useState<Kind|null>(null);
 const path=`/api/drafts/${encodeURIComponent(draftId)}/media`;
 const refresh=useCallback(async()=>{const res=await fetch(path,{cache:'no-store'});if(!res.ok)throw Error('تعذّر تحميل ملفات المكان.');const d=await res.json();setMedia({menu:d.media?.menu??null,video:d.media?.video??null})},[path]);
 useEffect(()=>{if(open){setLoading(true);void refresh().catch(()=>setMessage('تعذّر تحميل ملفات المكان.')).finally(()=>setLoading(false))}},[open,refresh]);
 async function upload(kind:Kind,file:File){
  const isMenu=kind==='menu';
  const mimes=isMenu?MENU_MIMES:VIDEO_MIMES,max=isMenu?10*1024*1024:50*1024*1024;
  setMessage('');
  if(!mimes.includes(file.type)||file.size>max){setMessage(isMenu?'ارفع ملف منيو PDF أو صورة (JPG/PNG/WebP) بحجم حتى ١٠ ميجابايت.':'ارفع فيديو MP4 أو WebM بحجم حتى ٥٠ ميجابايت.');return}
  setBusy(kind);setProgress(0);
  try{
   const sign=await fetch('/api/media/sign-upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,mime:file.type})});
   const sd=await sign.json().catch(()=>({}));
   if(!sign.ok||!sd.signedUrl)throw Error(sd.error||'تعذّر تجهيز الرفع.');
   await new Promise<void>((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('PUT',sd.signedUrl);xhr.setRequestHeader('Content-Type',file.type);
    xhr.upload.onprogress=e=>{if(e.lengthComputable)setProgress(Math.round(e.loaded/e.total*100))};
    xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error('فشل رفع الملف.'));
    xhr.onerror=()=>reject(Error('فشل رفع الملف.'));
    xhr.send(file);
   });
   const attach=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,path:sd.path,name:file.name,mime:file.type})});
   const ad=await attach.json().catch(()=>({}));
   if(!attach.ok)throw Error(ad.error||'تم رفع الملف لكن تعذّر حفظه في المسودة.');
   await refresh();setMessage(isMenu?'تم حفظ ملف المنيو في المسودة.':'تم حفظ الفيديو في المسودة.');
  }catch(error){setMessage(error instanceof Error?error.message:'تعذّر رفع الملف.')}
  finally{setBusy('');setProgress(0)}
 }
 async function remove(kind:Kind){
  if(busy)return;
  setBusy(kind);setMessage('');
  try{const res=await fetch(`${path}?kind=${kind}`,{method:'DELETE'});if(!res.ok)throw Error('تعذّر حذف الملف.');await refresh();setMessage('تم حذف الملف من المسودة.')}
  catch(error){setMessage(error instanceof Error?error.message:'تعذّر حذف الملف.')}
  finally{setBusy('')}
 }
 const Block=({kind,title,accept,hint}:{kind:Kind;title:string;accept:string;hint:string})=>(
  <div className="owner-media-block">
   <strong>{title}</strong>
   {media[kind]
    ?<div className="owner-media-row"><span className="owner-media-name">{media[kind]!.name}</span><button type="button" disabled={!!busy} onClick={()=>setPendingRemove(kind)}>حذف الملف</button></div>
    :<p className="owner-media-hint">{hint}</p>}
   <label className="owner-upload-label">{media[kind]?'استبدال الملف':'رفع ملف'}<input type="file" accept={accept} disabled={!!busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void upload(kind,f)}}/></label>
   {busy===kind&&progress>0&&<p role="status">جارٍ الرفع… {progress}%</p>}
  </div>);
 return <div className="owner-images"><button type="button" onClick={()=>setOpen(!open)} aria-expanded={open}>{open?'إخفاء ملفات المكان':'ملفات المكان (المنيو والفيديو)'}</button>{open&&<div>
  <p>بدل كتابة الأصناف واحد واحد: ارفع ملف المنيو (PDF أو صورة حتى ١٠ ميجابايت) وسيظهر في تبويب «المنيو» بصفحة مكانك. والفيديو (MP4 أو WebM حتى ٥٠ ميجابايت) يظهر في صفحة المكان ويُشاهد داخل الموقع. الملفات تُرسل مع طلب المراجعة، وما بتتنشرش غير بعد الموافقة.</p>
  {loading&&<p role="status">بنحمّل ملفات المكان…</p>}
  <Block kind="menu" title="ملف المنيو" accept="application/pdf,image/jpeg,image/png,image/webp" hint="ارفع ملف PDF أو صورة تحتوي المنيو كامل."/>
  <Block kind="video" title="فيديو المكان" accept="video/mp4,video/webm" hint="ارفع فيديو قصير عن المكان يُشاهد داخل صفحة المكان."/>
  {message&&<p role="status">{message}</p>}
 </div>}<ConfirmDialog open={pendingRemove!==null} title={pendingRemove==='menu'?'حذف ملف المنيو':'حذف ملف الفيديو'} message="حذف الملف من المسودة؟ النسخ المرسلة للمراجعة تحتفظ بنسختها." confirmLabel="احذف الملف" danger busy={!!busy} onClose={()=>setPendingRemove(null)} onConfirm={()=>{const k=pendingRemove;setPendingRemove(null);if(k)void remove(k);}}/></div>;
}
