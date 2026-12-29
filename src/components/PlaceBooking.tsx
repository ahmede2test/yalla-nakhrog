'use client';
import {useEffect,useState} from 'react';
import {Armchair,Bike,CalendarHeart,CheckCircle2,MessageCircle,X} from 'lucide-react';
import {whatsappLink} from '@/lib/amenities';

/*
 * «احجز / اطلب» — من غير أي تسجيل.
 * الزائر بيختار نوع الطلب، بيملا ٣–٤ حقول، وبيتفتح واتساب صاحب المكان برسالة
 * جاهزة فيها كل التفاصيل. مفيش حساب، مفيش دفع، ومفيش انتظار موافقة.
 * الاسم والرقم بيتحفظوا على جهاز الزائر بس (localStorage) عشان المرة الجاية
 * يبقى ضغطة واحدة — ومن غير ما نبعت حاجة لأي سيرفر.
 */

type Kind='table'|'order'|'event';
const TABS:{id:Kind;label:string;icon:typeof Armchair}[]=[
 {id:'table',label:'احجز ترابيزة',icon:Armchair},
 {id:'order',label:'اطلب أوردر',icon:Bike},
 {id:'event',label:'حجز مناسبة',icon:CalendarHeart},
];
const TIMES=['1:00 م','2:00 م','3:00 م','4:00 م','5:00 م','6:00 م','7:00 م','8:00 م','9:00 م','10:00 م','11:00 م','12:00 ص'];
const PEOPLE=['2','3','4','5','6','7','8','10+'];
const OCCASIONS=['عيد ميلاد','خطوبة / كتب كتاب','لمة أصحاب','مناسبة عمل','أخرى'];
const STORE='yn-book-v1';

export default function PlaceBooking({placeId,placeName,phone,hasMenu=false}:{placeId:string;placeName:string;phone?:string|null;hasMenu?:boolean}){
 const [kind,setKind]=useState<Kind|null>(null);
 const [people,setPeople]=useState('4');
 const [day,setDay]=useState('النهاردة');
 const [time,setTime]=useState('9:00 م');
 const [name,setName]=useState('');
 const [mobile,setMobile]=useState('');
 const [orderText,setOrderText]=useState('');
 const [orderMode,setOrderMode]=useState<'استلام'|'توصيل'>('استلام');
 const [occasion,setOccasion]=useState(OCCASIONS[0]);
 const [err,setErr]=useState('');
 const [sentLink,setSentLink]=useState<string|null>(null);

 useEffect(()=>{
  try{const raw=localStorage.getItem(STORE);if(raw){const v=JSON.parse(raw);if(typeof v?.name==='string')setName(v.name);if(typeof v?.mobile==='string')setMobile(v.mobile)}}catch{}
 },[STORE]);

 useEffect(()=>{
  if(!kind)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};
  document.addEventListener('keydown',onKey);
  document.body.style.overflow='hidden';
  return()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=''};
 },[kind]);

 function close(){setKind(null);setErr('');setSentLink(null)}

 function message(){
  const head=kind==='table'?'🪑 حجز ترابيزة':kind==='order'?'🛍️ طلب أوردر':'🎉 حجز مناسبة';
  const lines=[`${head} — ${placeName}`];
  if(kind==='table'){lines.push(`👥 ${people} أفراد`,`🕘 ${day} · ${time}`)}
  if(kind==='order'){lines.push(`📦 ${orderMode}`,`🕘 ${day} · ${time}`,`📝 ${orderText.trim()}`)}
  if(kind==='event'){lines.push(`🎈 ${occasion}`,`👥 ${people} أفراد`,`📅 ${day} · ${time}`)}
  lines.push(`👤 ${name.trim()} · ${mobile.trim()}`);
  lines.push('📍 جاي من يلا نخرج');
  lines.push(`https://yalla-nakhrog.vercel.app/catalog/${placeId}`);
  return lines.join('\n');
 }

 function send(){
  const n=name.trim(),m=mobile.replace(/\D/g,'');
  if(n.length<2){setErr('اكتب اسمك عشان المكان يعرف مين بيسأل.');return}
  if(!/^01[0125]\d{8}$/.test(m)){setErr('رقم الموبايل لازم يكون ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.');return}
  if(kind==='order'&&orderText.trim().length<3){setErr('اكتب طلبك في الخانة الأول.');return}
  const link=whatsappLink(phone,message());
  if(!link){setErr('المكان لسه مفعّلش استقبال الطلبات على واتساب.');return}
  setErr('');
  try{localStorage.setItem(STORE,JSON.stringify({name:n,mobile:m}))}catch{}
  setSentLink(link);
  window.open(link,'_blank','noopener');
 }

 if(!phone||!whatsappLink(phone)){
  return <a className="pd-cover-cta is-quiet" href="/contact" title="المكان لسه مفعّلش الحجز المباشر"><MessageCircle size={18}/> اطلب حجز — كلّمنا</a>;
 }

 const active=TABS.find(t=>t.id===kind);
 return <>
  <div className="pb-triggers">
   {TABS.map(({id,label,icon:Icon})=>(
    <button key={id} type="button" className={'pd-cover-cta'+(id==='order'?' is-whatsapp':'')} onClick={()=>{setKind(id);setErr('');setSentLink(null)}}>
     <Icon size={18}/> {label}
    </button>
   ))}
  </div>
  {kind&&<div className="pb-sheet" role="dialog" aria-modal="true" aria-label={active?.label} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="pb-card">
    <div className="pb-head">
     <h3>{sentLink?'تم':active?.label} · {placeName}</h3>
     <button type="button" className="pb-close" aria-label="إغلاق" onClick={close}><X size={18}/></button>
    </div>
    {sentLink?<div className="pb-done">
     <CheckCircle2 size={40} color="#128c4a"/>
     <h4>جهزنا رسالتك على واتساب</h4>
     <p>لو واتساب ما فتحش لوحده، دوس الزرار ده — الرسالة فيها كل التفاصيل جاهزة، والمكان هو اللي بيأكد.</p>
     <a href={sentLink} target="_blank" rel="noreferrer"><MessageCircle size={18}/> افتح واتساب المكان</a>
    </div>:<>
     <div className="pb-tabs">{TABS.map(({id,label,icon:Icon})=>(
      <button key={id} type="button" className={'pb-tab'+(kind===id?' active':'')} onClick={()=>{setKind(id);setErr('')}}><Icon size={16}/> {label}</button>
     ))}</div>
     <div className="pb-grid">
      {kind!=='order'&&<div className="pb-field full"><span>عدد الأفراد</span><div className="pb-chips">{PEOPLE.map(v=>(
       <button key={v} type="button" className={'pb-chip'+(people===v?' active':'')} onClick={()=>setPeople(v)}>{v}</button>
      ))}</div></div>}
      {kind==='order'&&<div className="pb-field full"><span>إيه اللي تحبه؟</span><textarea value={orderText} onChange={e=>setOrderText(e.target.value)} placeholder="مثال: ٢ قهوة تركي + طبق فطار — من غير سكر" maxLength={300}/></div>}
      {kind==='order'&&<div className="pb-field full"><span>استلام ولا توصيل؟</span><div className="pb-chips">{(['استلام','توصيل'] as const).map(v=>(
       <button key={v} type="button" className={'pb-chip'+(orderMode===v?' active':'')} onClick={()=>setOrderMode(v)}>{v}</button>
      ))}</div></div>}
      {kind==='event'&&<div className="pb-field full"><span>نوع المناسبة</span><div className="pb-chips">{OCCASIONS.map(v=>(
       <button key={v} type="button" className={'pb-chip'+(occasion===v?' active':'')} onClick={()=>setOccasion(v)}>{v}</button>
      ))}</div></div>}
      <div className="pb-field"><span>{kind==='event'?'اليوم':'اليوم'}</span><select value={day} onChange={e=>setDay(e.target.value)}><option>النهاردة</option><option>بكرة</option><option>بعد بكرة</option></select></div>
      <div className="pb-field"><span>{kind==='event'?'ميعاد المناسبة':'الساعة'}</span><select value={time} onChange={e=>setTime(e.target.value)}>{TIMES.map(t=><option key={t}>{t}</option>)}</select></div>
      <div className="pb-field full"><span>اسمك</span><input value={name} onChange={e=>setName(e.target.value)} placeholder="الاسم اللي المكان ينادي بيه" autoComplete="name"/></div>
      <div className="pb-field full"><span>رقم موبايلك (عشان يرد عليك)</span><input value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="01xxxxxxxxx" inputMode="tel" autoComplete="tel" maxLength={14}/></div>
     </div>
     {err&&<p className="pb-err" role="alert">{err}</p>}
     <button type="button" className="pb-submit" onClick={send}><MessageCircle size={19}/> ابعت على واتساب المكان</button>
     <p className="pb-note">مفيش تسجيل ومفيش دفع — الطلب بيروح للمكان على واتساب وهو اللي بيأكد. {hasMenu?'المينيو موجود في صفحة المكان.':''}</p>
    </>}
   </div>
  </div>}
 </>;
}
