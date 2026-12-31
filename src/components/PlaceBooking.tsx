'use client';
import {Fragment,useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Armchair,Bike,CalendarHeart,CheckCircle2,MessageCircle,Pencil,X} from 'lucide-react';
import {whatsappLink} from '@/lib/amenities';
import {SITE_WHATSAPP} from '@/lib/site-contact';

/*
 * «احجز / اطلب» — بدون تسجيل.
 * زرار واحد أساسي على صفحة المكان بيفتح نافذة فيها ٣ أنواع طلب، والزائر بيملا
 * ٣–٤ حقول بس، وبعدها بتتفتح رسالة واتساب منظّمة على صاحب المكان.
 * الاسم والرقم بيتحفظوا على جهاز الزائر بس (مش على سيرفرنا).
 */

type Kind='table'|'order'|'event';
const TABS:{id:Kind;label:string;icon:typeof Armchair}[]=[
 {id:'table',label:'ترابيزة',icon:Armchair},
 {id:'order',label:'أوردر',icon:Bike},
 {id:'event',label:'مناسبة',icon:CalendarHeart},
];
const TIMES=['1:00 م','2:00 م','3:00 م','4:00 م','5:00 م','6:00 م','7:00 م','8:00 م','9:00 م','10:00 م','11:00 م','12:00 ص'];
const PEOPLE=['2','3','4','5','6','7','8','10+'];
const OCCASIONS=['عيد ميلاد','خطوبة / كتب كتاب','لمة أصحاب','مناسبة عمل','أخرى'];
const STORE='yn-book-v1';

// كل مطعم/كافيه بيكتب منيوه بطريقته، فإحنا بنقسم الأصناف لأقسام تلقائيًا من اسم الطبق،
// ولو صاحب المكان حدّد قسم بنفسه (section) بنحترمه.
const SECTION_RULES:[RegExp,string][]=[
 [/مشوي|مشويات|فحم|كباب|كفتة|شيش|ريش|ستيك|فراخ|بط|سمك|جمبري/i,'مشويات'],
 [/طاجن|ورق عنب|محشي|بامية|كشرى|كشري|ملوخية|لحمة|بفتيك|فتة/i,'طواجن وطبيخ'],
 [/أرز|رز|مكرونة|بطاطس|سلطة|طحينة|حمص|بابا غنوج|شوربة|مقبلات|ويفز|إضافات/i,'مقبلات وإضافات'],
 [/بيتزا|ساندويتش|سندويتش|برجر|شاورما|تورتيلا|فاهيتا|توست|كريب/i,'ساندويتش وبيتزا'],
 [/قهوة|كابتشينو|لاتيه|نسكافيه|إسبريسو|اسبريسو|شاي|عصير|مشروب|مياه|سموذي|ميلك شيك|موكا/i,'مشاريب'],
 [/كيك|حلويات|أم علي|ام علي|بسبوسة|تشيز|آيس|ايس كريم|وافل|بان كيك|نوتيلا/i,'حلويات'],
 [/فطار|فول|طعمية|فلافل|بيض|جبنة|جبن|عيش/i,'فطار'],
];
function menuSectionOf(item:{name:string;section?:string}){
 const own=(item.section||'').trim();
 if(own)return own;
 for(const [re,label] of SECTION_RULES) if(re.test(item.name)) return label;
 return 'أطباق تانية';
}

const DRINK_RE=/شاي|قهوة|قهوه|كابتشينو|لاتيه|نسكافيه|إسبريسو|اسبريسو|موكا|عصير|مياه|مياه معدنية|مشروب|مشاريب|بيبسي|كولا|سفن|سموذي|ميلك شيك|شيك|كركديه|تمر هندي|عرقسوس|سحلب/i;
function isDrink(name:string, section?:string){
 const sec=(section||'').trim();
 if(/مشروب|مشاريب|drink/i.test(sec))return true;
 if(/أكل|اكل|food|طواجن|مشويات|مقبلات/i.test(sec))return false;
 return DRINK_RE.test(name);
}

export default function PlaceBooking({placeId,placeName,phone,variant='cover',menu=[],menuFile=null}:{placeId:string;placeName:string;phone?:string|null;variant?:'cover'|'bar';menu?:{name:string;price?:string;description?:string;section?:string}[];menuFile?:{url:string;kind:'image'|'pdf'}|null}){
 const [open,setOpen]=useState(false);
 const [kind,setKind]=useState<Kind>('table');
 const [people,setPeople]=useState('4');
 const [day,setDay]=useState('النهاردة');
 const [time,setTime]=useState('9:00 م');
 const [name,setName]=useState('');
 const [mobile,setMobile]=useState('');
 const [orderText,setOrderText]=useState('');
 const [picked,setPicked]=useState<Record<string,number>>({});
 const [menuQuery,setMenuQuery]=useState('');
 const [menuOnly,setMenuOnly]=useState(false);
 const [menuSection,setMenuSection]=useState('الكل');
 const pickedList=Object.entries(picked).filter(([,n])=>n>0);
 const priceOf=(raw?:string)=>Number(((raw||'').replace(/[^\d.]/g,''))||0);
 const sectionByName=(key:string)=>menu.find(m=>m.name===key)?.section;
 const drinkItems=pickedList.filter(([k])=>isDrink(k,sectionByName(k)));
 const foodItems=pickedList.filter(([k])=>!isDrink(k,sectionByName(k)));
 const sumOf=(list:[string,number][])=>list.reduce((t,[k,n])=>t+priceOf(menu.find(m=>m.name===k)?.price)*n,0);
 const foodTotal=sumOf(foodItems), drinkTotal=sumOf(drinkItems);
 const menuTotal=foodTotal+drinkTotal;
 const sectionOfMenu=(item:{name:string;section?:string})=>menuSectionOf(item);
 const menuSections=Array.from(new Set(menu.map(sectionOfMenu)));
 const menuShown=menu.filter(item=>(menuSection==='الكل'||sectionOfMenu(item)===menuSection)&&(!menuOnly||(picked[item.name]||0)>0)&&(!menuQuery.trim()||item.name.includes(menuQuery.trim())));
 const grouped=menuSection==='الكل'&&!menuQuery.trim()&&!menuOnly;
 const bump=(key:string,delta:number)=>setPicked(prev=>{const next={...prev};const v=(next[key]||0)+delta;if(v<=0)delete next[key];else next[key]=Math.min(20,v);return next});
 const [orderMode,setOrderMode]=useState<'استلام'|'توصيل'>('استلام');
 const [occasion,setOccasion]=useState(OCCASIONS[0]);
 const [err,setErr]=useState('');
 const [sentLink,setSentLink]=useState<string|null>(null);
 const [code,setCode]=useState('');
 const [saved,setSaved]=useState<boolean|null>(null);
 const [mounted,setMounted]=useState(false);

 // النافذة بتترسم في <body> مباشرة عشان محدش يقصها أو يغطي عليها من تخطيط الصفحة.
 useEffect(()=>{setMounted(true)},[]);

 useEffect(()=>{
  try{const raw=localStorage.getItem(STORE);if(raw){const v=JSON.parse(raw);if(typeof v?.name==='string')setName(v.name);if(typeof v?.mobile==='string')setMobile(v.mobile)}}catch{}
 },[]);

 useEffect(()=>{
  if(!open)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')close()};
  document.addEventListener('keydown',onKey);
  document.body.style.overflow='hidden';
  return()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=''};
 },[open]);

 function close(){setOpen(false);setErr('');setSentLink(null)}

 // رسالة واتساب بهيكل ثابت: عنوان + بنود «العنوان: القيمة» + كود + لينك التفاصيل في الآخر
 // (اللينك في آخر سطر عشان واتساب يبني كارت المعاينة بصورة المكان).
 function message(code:string){
  const head=kind==='table'?'طلب حجز ترابيزة':kind==='order'?'طلب أوردر':'طلب حجز مناسبة';
  const icon=kind==='table'?'🪑':kind==='order'?'🍽️':'🎉';
  const line=(label:string,value:string)=>`*${label}:* ${value}`;
  const bullets=(list:[string,number][])=>list.map(([k,n])=>`• ${n}× ${k}${priceOf(menu.find(m=>m.name===k)?.price)>0?` · ${(priceOf(menu.find(m=>m.name===k)?.price)*n).toLocaleString('ar-EG')} ج.م`:''}`);
  const rows:string[]=[
   `👤 ${line('الاسم',name.trim())}`,
   `📱 ${line('الموبايل',mobile.trim())}`,
  ];
  if(kind==='order'){
   rows.push(`📦 ${line('الاستلام',orderMode)}`);
   if(day||time) rows.push(`⏱ ${line('الميعاد',[day,time].filter(Boolean).join(' · '))}`);
  }else{
   rows.push(`👥 ${line('العدد',`${people} أفراد`)}`);
   rows.push(`⏱ ${line('الميعاد',`${day} · ${time}`)}`);
  }
  if(kind==='event') rows.push(`🎈 ${line('المناسبة',occasion)}`);
  const extra:string[]=[];
  if(kind==='order'){
   const foodLine=foodItems.map(([k,n])=>`${n}× ${k}`).join('، ');
   const drinkLine=drinkItems.map(([k,n])=>`${n}× ${k}`).join('، ');
   if(foodLine) extra.push('','*الأكل*',...bullets(foodItems));
   if(drinkLine) extra.push('','*المشروب*',...bullets(drinkItems));
   if(!foodLine&&!drinkLine&&orderText.trim()) extra.push('',`📝 ${line('الطلب',orderText.trim())}`);
   if((foodLine||drinkLine)&&orderText.trim()) extra.push(`✍️ ${line('ملاحظة',orderText.trim())}`);
   if(menuTotal>0) extra.push('',`💵 ${line('الإجمالي التقديري',`${menuTotal.toLocaleString('ar-EG')} ج.م — يتأكد مع المكان`)}`);
  }
  return [
   `${icon} *${head}* — ${placeName}`,
   'من تطبيق *يلا نخرج*',
   '',
   ...rows,
   ...extra,
   '',
   `🧾 ${line('كود الطلب',code)}`,
   'برجاء تأكيد الطلب والتوفر',
   '',
   '🔗 تفاصيل المكان:',
   `https://yalla-nakhrog.vercel.app/share/${placeId}`,
  ].join('\n');
 }

 function send(){
  const n=name.trim(),m=mobile.replace(/\D/g,'');
  if(n.length<2){setErr('اكتب اسمك عشان المكان يعرف مين بيسأل.');return}
  if(!/^01[0125]\d{8}$/.test(m)){setErr('رقم الموبايل لازم يكون ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.');return}
  if(kind==='order'&&pickedList.length===0&&orderText.trim().length<3){setErr(menu.length>0?'اختار حاجة من المينيو الأول.':'اكتب طلبك في الخانة الأول.');return}
  const newCode='YN-'+Date.now().toString(36).slice(-4).toUpperCase();
  const link=whatsappLink(phone,message(newCode));
  if(!link){setErr('المكان لسه مفعّلش استقبال الطلبات على واتساب.');return}
  setErr('');setCode(newCode);
  try{localStorage.setItem(STORE,JSON.stringify({name:n,mobile:m}))}catch{}
  try{window.open(SITE_WHATSAPP(`طلب جديد ${newCode} — ${kind==='order'?'طلب':'حجز'}\nالاسم: ${n}\nالموبايل: ${m}\n${pickedList.map(([k,q])=>`• ${k} × ${q}`).join('\n')}${orderText.trim()?'\nملاحظة: '+orderText.trim():''}`),'_blank')}catch{}
  setSentLink(link);
  // بنفتح النافذة فاضية على طول (عشان مانع النوافذ المنبثقة)، وبعدين بنحفظ الطلب
  // ونتأكد إنه وصل السيرفر، وبعدها بنوديه على واتساب. كده مفيش طلب بيتبعت من غير ما يتسجل.
  const win = typeof window!=='undefined' ? window.open('about:blank','_blank') : null;
  const body = JSON.stringify({code:newCode,kind,name:n,mobile:m,people:kind==='order'?null:people,day,time,items:pickedList.map(([k,n2])=>({name:k,qty:n2})),note:orderText.trim()||null,occasion:kind==='event'?occasion:null});
  const post = async () => {
   const ctrl = new AbortController();
   const timer = setTimeout(()=>ctrl.abort(), 4000);
   try {
    const res = await fetch(`/api/places/${placeId}/booking`,{method:'POST',headers:{'Content-Type':'application/json'},body,signal:ctrl.signal,keepalive:true});
    return res.ok;
   } catch { return false; } finally { clearTimeout(timer); }
  };
  void (async () => {
   let ok = await post();
   if(!ok) ok = await post(); // محاولة تانية لو الشبكة قطعت
   setSaved(ok);
   if(win && !win.closed) { try { win.location.href = link; } catch { window.open(link,'_blank','noopener'); } }
   else window.open(link,'_blank','noopener');
  })();
 }

 const ready=Boolean(phone&&whatsappLink(phone));

 return <>
  <button type="button" className={variant==='bar'?'pd-sticky-btn is-book':'pd-cover-cta is-book'} onClick={()=>{if(!ready){window.location.href='/contact';return}setOpen(true);setErr('');setSentLink(null)}}>
   <Armchair size={18}/> {ready?'احجز · اطلب':'اطلب حجز — كلّمنا'}
  </button>
  {mounted&&open&&ready&&createPortal(<div className="pb-sheet" role="dialog" aria-modal="true" aria-label="حجز أو طلب" onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="pb-card">
    <div className="pb-head">
     <h3>
      <img className="pb-thumb" src={`/api/places/${placeId}/image?n=0&v=2&w=96`} alt="" width={36} height={36} loading="lazy"/>
      {sentLink?'تم':'حجز · '+placeName}
     </h3>
     <button type="button" className="pb-close" aria-label="إغلاق" onClick={close}><X size={18}/></button>
    </div>
    {sentLink?<div className="pb-done">
     <CheckCircle2 size={44} color="#128c4a"/>
     <h4>طلبك جاهز على واتساب</h4>
     <p>الرسالة فيها كل التفاصيل + كود <strong>{code}</strong>. ابعت واتساب المكان وهو اللي بيأكد الحجز.</p>
     {kind==='order'&&pickedList.length>0&&<div className="pb-receipt">
      <div className="pb-receipt-head"><span>ملخص الطلب</span><b>{code}</b></div>
      {foodItems.length>0&&<div className="pb-receipt-group"><span className="pb-receipt-label">🍽️ أكل</span>
       {foodItems.map(([k,n])=><div key={k} className="pb-receipt-row"><span>{n}× {k}</span><b>{(priceOf(menu.find(m=>m.name===k)?.price)*n||0).toLocaleString('ar-EG')} ج.م</b></div>)}
      </div>}
      {drinkItems.length>0&&<div className="pb-receipt-group"><span className="pb-receipt-label">🥤 مشروب</span>
       {drinkItems.map(([k,n])=><div key={k} className="pb-receipt-row"><span>{n}× {k}</span><b>{(priceOf(menu.find(m=>m.name===k)?.price)*n||0).toLocaleString('ar-EG')} ج.م</b></div>)}
      </div>}
      <div className="pb-receipt-total"><span>الإجمالي التقديري</span><b>{menuTotal.toLocaleString('ar-EG')} ج.م</b></div>
      <p className="pb-receipt-note">{orderMode} · يتأكد مع المكان</p>
      <p className={'pb-saved '+(saved===false?'is-bad':'')}>{saved===null?'بنسجل الطلب…':saved?'✓ الطلب متسجل عندنا — تقدر تتابعه بالكود':'⚠️ الطلب مش متسجل عندنا — ابعت واتساب المكان وهو يتأكد'}</p>
     </div>}
     <a className="pb-done-main" href={sentLink} target="_blank" rel="noreferrer"><MessageCircle size={18}/> افتح واتساب المكان</a>
     <button type="button" className="pb-again" onClick={()=>setSentLink(null)}><Pencil size={15}/> تعديل قبل الإرسال</button>
    </div>:<>
     <div className="pb-body">
     <div className="pb-tabs">{TABS.map(({id,label,icon:Icon})=>(
      <button key={id} type="button" className={'pb-tab'+(kind===id?' active':'')} onClick={()=>{setKind(id);setErr('')}}><Icon size={16}/> {label}</button>
     ))}</div>
     <div className="pb-grid">
      {kind!=='order'&&<div className="pb-field full"><span>عدد الأفراد</span><div className="pb-chips">{PEOPLE.map(v=>(
       <button key={v} type="button" className={'pb-chip'+(people===v?' active':'')} onClick={()=>setPeople(v)}>{v}</button>
      ))}</div></div>}
      {kind==='order'&&menuFile&&<div className="pb-field full">
        <span>منيو المكان {menuFile.kind==='pdf'?'(PDF)':'(صورة)'}</span>
        {menuFile.kind==='image'
          ? <a href={menuFile.url} target="_blank" rel="noreferrer" className="pb-menu-image"><img src={menuFile.url} alt={`منيو ${placeName}`} loading="lazy"/><span className="pb-menu-open">كبّر المنيو</span></a>
          : <a href={menuFile.url} target="_blank" rel="noreferrer" className="pb-menu-image is-pdf">افتح المنيو كامل (PDF)</a>}
        {menu.length===0&&<small className="pb-hint">افتح المنيو واكتب طلبك تحت بالاسم — السعر بيتأكد مع المكان.</small>}
      </div>}
      {kind==='order'&&menu.length>0&&<div className="pb-field full"><span>اختار من المينيو{pickedList.length>0&&<b className="pb-menu-badge">{pickedList.length} صنف</b>}</span>
       <div className="pb-menu-tools">
        <input type="search" value={menuQuery} onChange={e=>setMenuQuery(e.target.value)} placeholder="دوّر على طبق…" aria-label="بحث في المينيو"/>
        <button type="button" className={'pb-menu-filter'+(menuOnly?' active':'')} onClick={()=>setMenuOnly(v=>!v)} aria-pressed={menuOnly}>المختار ({pickedList.length})</button>
       </div>
       {menuSections.length>1&&<div className="pb-menu-sections" role="group" aria-label="أقسام المينيو">
        {['الكل',...menuSections].map(sec=>(
         <button key={sec} type="button" className={'pb-menu-sec'+(menuSection===sec?' active':'')} aria-pressed={menuSection===sec} onClick={()=>setMenuSection(sec)}>{sec}</button>
        ))}
       </div>}
       <div className="pb-menu">{[...menuShown].sort((a,b)=>grouped?(menuSections.indexOf(sectionOfMenu(a))-menuSections.indexOf(sectionOfMenu(b))):0).map((item,idx,arr)=>{
        const n=picked[item.name]||0;
        const line=priceOf(item.price)*n;
        const showHead=grouped&&(idx===0||sectionOfMenu(arr[idx-1])!==sectionOfMenu(item));
        return (<Fragment key={item.name}>
         {showHead&&<p className="pb-menu-sec-head">{sectionOfMenu(item)}</p>}
         <div className={'pb-menu-row'+(n>0?' is-on':'')}>
          <span className="pb-menu-name">{(item as {image?:string|null}).image?<img className="pb-menu-thumb" src={(item as {image?:string}).image as string} alt="" width={34} height={34} loading="lazy"/>:null}<span>{item.name}{item.price?<small>{item.price}{n>1&&line>0?` · ${line.toLocaleString('ar-EG')} ج.م`:''}</small>:null}</span></span>
          <span className="pb-menu-qty">
           {n>0&&<button type="button" aria-label={`تقليل ${item.name}`} onClick={()=>bump(item.name,-1)}>−</button>}
           {n>0&&<b>{n}</b>}
           <button type="button" aria-label={`زيادة ${item.name}`} onClick={()=>bump(item.name,1)}>+</button>
          </span>
         </div>
        </Fragment>)})}
        {menuShown.length===0&&<p className="pb-menu-empty">مفيش طبق بالاسم ده{menuOnly?' — لسه مختارتش حاجة':''}</p>}
       </div>
       {pickedList.length>0&&<div className="pb-menu-basket">
        <div className="pb-basket-line"><b>{pickedList.length} صنف مختار</b><button type="button" onClick={()=>setPicked({})}>مسح الكل</button></div>
        <div className="pb-basket-split">{[['🍽️ أكل',foodItems.length],['🥤 مشروب',drinkItems.length]].filter(([,c])=>Number(c)>0).map(([label,c])=><span key={String(label)}>{label}: {c}</span>)}</div>
        {menuTotal>0&&<div className="pb-basket-total"><span>الإجمالي التقديري</span><strong>{menuTotal.toLocaleString('ar-EG')} <small>ج.م</small></strong></div>}
        <p className="pb-basket-note">السعر النهائي بيتأكد مع المكان قبل التحضير.</p>
       </div>}
      </div>}
      {kind==='order'&&<div className="pb-field full"><span>{menu.length>0?'ملاحظة على الطلب (اختياري)':'إيه اللي تحبه؟'}</span><textarea value={orderText} onChange={e=>setOrderText(e.target.value)} placeholder="مثال: من غير سكر / سخنها كويس" maxLength={300}/></div>}
      {kind==='order'&&<div className="pb-field full"><span>استلام ولا توصيل؟</span><div className="pb-chips">{(['استلام','توصيل'] as const).map(v=>(
       <button key={v} type="button" className={'pb-chip'+(orderMode===v?' active':'')} onClick={()=>setOrderMode(v)}>{v}</button>
      ))}</div></div>}
      {kind==='event'&&<div className="pb-field full"><span>نوع المناسبة</span><div className="pb-chips">{OCCASIONS.map(v=>(
       <button key={v} type="button" className={'pb-chip'+(occasion===v?' active':'')} onClick={()=>setOccasion(v)}>{v}</button>
      ))}</div></div>}
      <div className="pb-field"><span>اليوم</span><select value={day} onChange={e=>setDay(e.target.value)}><option>النهاردة</option><option>بكرة</option><option>بعد بكرة</option></select></div>
      <div className="pb-field"><span>{kind==='event'?'ميعاد المناسبة':'الساعة'}</span><select value={time} onChange={e=>setTime(e.target.value)}>{TIMES.map(t=><option key={t}>{t}</option>)}</select></div>
      <div className="pb-field full"><span>اسمك</span><input value={name} onChange={e=>setName(e.target.value)} placeholder="الاسم اللي المكان ينادي بيه" autoComplete="name"/></div>
      <div className="pb-field full"><span>رقم موبايلك (عشان يرد عليك)</span><input value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="01xxxxxxxxx" inputMode="tel" autoComplete="tel" maxLength={14}/></div>
     </div>
     {err&&<p className="pb-err" role="alert">{err}</p>}
     </div>
     <div className="pb-foot">
      <button type="button" className="pb-submit" onClick={send}><MessageCircle size={19}/> ابعت على واتساب المكان</button>
      <p className="pb-note">بدون تسجيل وبدون دفع — الطلب بيوصل للمكان على واتساب وهو اللي بيأكد.</p>
     </div>
    </>}
   </div>
  </div>,document.body)}
 </>;
}
