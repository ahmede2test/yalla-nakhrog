'use client';
import {useEffect,useRef,useState} from 'react';
import {User,Upload,Trash2,Save,Link2,ShieldCheck,MapPin,AtSign,Info} from 'lucide-react';

type Profile={
 email:string;role:'admin'|'owner'|'visitor';username:string;displayName:string;about:string;
 avatarUrl:string;google:boolean;emailLogin:boolean;
};

// تصغير الصورة في المتصفح قبل الرفع (أقصى 512 بكسل) عشان الرفع يبقى سريع وآمن.
async function shrink(file:File):Promise<Blob>{
 const bitmap=await createImageBitmap(file).catch(()=>null);
 if(!bitmap)return file;
 const max=512;
 const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
 const w=Math.round(bitmap.width*scale),h=Math.round(bitmap.height*scale);
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');
 if(!ctx)return file;
 ctx.drawImage(bitmap,0,0,w,h);
 const blob=await new Promise<Blob|null>(res=>canvas.toBlob(b=>res(b),'image/jpeg',0.86));
 return blob??file;
}

export default function ProfilePanel(){
 const [profile,setProfile]=useState<Profile|null>(null);
 const [username,setUsername]=useState('');
 const [displayName,setDisplayName]=useState('');
 const [about,setAbout]=useState('');
 const [busy,setBusy]=useState(false);
 const [msg,setMsg]=useState('');
 const [err,setErr]=useState('');
 const fileRef=useRef<HTMLInputElement>(null);

 useEffect(()=>{
  let alive=true;
  fetch('/api/account/profile',{cache:'no-store'}).then(r=>r.ok?r.json():null)
   .then((d:Profile|null)=>{if(!alive||!d)return;setProfile(d);setUsername(d.username);setDisplayName(d.displayName);setAbout(d.about)})
   .catch(()=>{});
  return ()=>{alive=false};
 },[]);

 async function save(){
  setBusy(true);setMsg('');setErr('');
  try{
   const res=await fetch('/api/account/profile',{method:'PATCH',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({username,displayName,about})});
   const data=await res.json().catch(()=>null);
   if(!res.ok){setErr(data?.error||'تعذّر حفظ التعديلات');return}
   setMsg('تم حفظ التعديلات.');
  }catch{setErr('مفيش اتصال')}finally{setBusy(false)}
 }

 async function upload(file:File){
  setBusy(true);setMsg('');setErr('');
  try{
   const blob=await shrink(file);
   const form=new FormData();
   form.append('file',new File([blob],'avatar.jpg',{type:blob.type||'image/jpeg'}));
   const res=await fetch('/api/account/avatar',{method:'POST',cache:'no-store',body:form});
   const data=await res.json().catch(()=>null);
   if(!res.ok){setErr(data?.error||'تعذّر رفع الصورة');return}
   setProfile(p=>p?{...p,avatarUrl:data?.avatarUrl||p.avatarUrl}:p);
   setMsg('تم تحديث صورة البروفايل.');
  }catch{setErr('تعذّر رفع الصورة')}finally{setBusy(false);if(fileRef.current)fileRef.current.value=''}
 }

 async function removeAvatar(){
  setBusy(true);setMsg('');setErr('');
  try{
   const res=await fetch('/api/account/avatar',{method:'DELETE',cache:'no-store'});
   if(!res.ok){setErr('تعذّر حذف الصورة');return}
   setProfile(p=>p?{...p,avatarUrl:''}:p);
   setMsg('تم حذف الصورة.');
  }catch{setErr('تعذّر حذف الصورة')}finally{setBusy(false)}
 }

 if(!profile)return null;
 const initial=(profile.displayName||profile.username||profile.email||'؟').trim().charAt(0).toUpperCase();

 return <div className="profile-grid">
  <section className="profile-main">
   <header className="profile-head"><span className="profile-badge"><User size={18}/></span><h3>تفاصيل حسابك</h3></header>

   <label className="profile-field">البريد الإلكتروني
    <input className="profile-input" dir="ltr" value={profile.email} readOnly disabled/>
   </label>

   <label className="profile-field">اسم المستخدم
    <div className="profile-input-wrap"><AtSign size={16}/><input className="profile-input" dir="ltr" value={username} onChange={e=>setUsername(e.target.value.replace(/[^a-zA-Z0-9._-]/g,'').slice(0,30))} placeholder="username" disabled={busy}/></div>
   </label>

   <label className="profile-field">الاسم الظاهر
    <div className="profile-input-wrap"><User size={16}/><input className="profile-input" value={displayName} onChange={e=>setDisplayName(e.target.value.slice(0,60))} placeholder="الاسم اللي يظهر للناس" disabled={busy}/></div>
   </label>

   <div className="profile-field">صورة البروفايل
    <div className="profile-avatar-row">
     {profile.avatarUrl
      ?<img className="profile-avatar" src={profile.avatarUrl} alt="صورة البروفايل" width={72} height={72}/>
      :<span className="profile-avatar profile-avatar-empty">{initial}</span>}
     <div className="profile-avatar-actions">
      <button className="account-secondary-btn" type="button" disabled={busy} onClick={()=>fileRef.current?.click()}><Upload size={15}/> اختر صورة</button>
      {profile.avatarUrl&&<button className="profile-remove" type="button" disabled={busy} onClick={removeAvatar}><Trash2 size={15}/> امسحها</button>}
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f)}}/>
      <span className="profile-hint">JPG أو PNG · أقصى حجم ٢ ميجابايت</span>
     </div>
    </div>
   </div>

   <label className="profile-field">About Yourself
    <textarea className="profile-input profile-textarea" value={about} maxLength={500} onChange={e=>setAbout(e.target.value)} placeholder="اكتب سطرين عنك…" disabled={busy}/>
   </label>

   {err&&<p className="profile-err" role="alert">{err}</p>}
   {msg&&<p className="profile-ok" role="status">{msg}</p>}

   <button className="account-submit" type="button" disabled={busy} onClick={save}>{busy?'بيحفظ…':<><Save size={16}/> حفظ التعديلات</>}</button>
  </section>

  <aside className="profile-side">
   <section className="profile-card">
    <header className="profile-head"><span className="profile-badge"><Link2 size={18}/></span><h3>الحسابات المرتبطة</h3></header>
    <div className="profile-linked"><span>Google</span><b>{profile.google?'مربوط':'مش مربوط'}</b></div>
    <div className="profile-linked"><span>بريد وكلمة سر</span><b>{profile.emailLogin?'مفعّل':'مش مفعّل'}</b></div>
   </section>

   <section className="profile-card">
    <header className="profile-head"><span className="profile-badge">{profile.role==='admin'?<ShieldCheck size={18}/>:<MapPin size={18}/>}</span><h3>نوع الحساب</h3></header>
    <p className="profile-role">{profile.role==='admin'?'مدير الموقع':profile.role==='owner'?'صاحب مكان':'زائر'}</p>
    <p className="profile-role-note">{profile.role==='admin'
     ?'صلاحياتك: مراجعة الأماكن، اعتماد النشر، إدارة الحسابات والباقات والإعدادات.'
     :profile.role==='owner'
     ?'صلاحياتك: إضافة أماكنك وتعديلها وإرسالها للمراجعة ومتابعة حالتها.'
     :'صلاحياتك: حفظ الأماكن المفضلة وتصفّح الدليل. مفيش صلاحية إضافة أماكن قبل تحويل الحساب لصاحب مكان.'}</p>
    <p className="profile-role-note"><Info size={13}/> كل حساب بيشوف اللي مسموح له بيه بس.</p>
   </section>
  </aside>
 </div>;
}
