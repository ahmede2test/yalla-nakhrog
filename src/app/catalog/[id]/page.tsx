import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Armchair,AtSign,CalendarCheck,Flame,BadgePercent,Bike,BookOpenText,Car,ClipboardList,Clock3,Coffee,CreditCard,Facebook,Gamepad2,Globe,Images,Instagram,Laptop,LayoutGrid,MapPin,MessageCircle,Navigation,Phone,ShieldCheck,Sparkles,Store,Sun,Tv,Users,UtensilsCrossed,Video,Wifi,type LucideIcon} from 'lucide-react';
import {fallbackBackground,resolveAmenities,whatsappLink} from '@/lib/amenities';
import {computeOpenStatus,type OpeningHours} from '@/lib/opening-hours';
import {classifyVideoUrl,extractYouTubeId,vimeoEmbedUrl,youtubeEmbedUrl} from '@/lib/video';
import PlaceChat from '@/components/PlaceChat';
import PlaceActionBeacon from '@/components/PlaceActionBeacon';
import ClaimPlace from '@/components/ClaimPlace';
import PlaceBooking from '@/components/PlaceBooking';
import PlaceDetailTabs from '@/components/PlaceDetailTabs';
import {readPlaceReviews} from '@/lib/server/place-reviews';
import SiteHeader from '@/components/SiteHeader';
import CatalogMap from '@/components/CatalogMap';
import PlaceGallery from '@/components/PlaceGallery';
import SuggestedPlaces,{CATEGORY_LABELS} from '@/components/SuggestedPlaces';
import type {SuggestedPlace} from '@/components/SuggestedPlaces';
import {catalogDetail,catalogEnabled,searchCatalog} from '@/lib/server/catalog';
import {breadcrumbLd,businessType,ldJson,typeLabel} from '@/lib/seo';
import {getPublishedMedia} from '@/lib/server/place-media';
import {readPlaceMenuFile,readPlaceVerified} from '@/lib/server/production-catalog';
import {z} from 'zod';

export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
 const SITE='https://yalla-nakhrog.vercel.app';let place:Place|null=null;
 try{const pid=z.string().uuid().safeParse((await params).id);if(pid.success&&catalogEnabled())place=await catalogDetail(pid.data) as Place|null}catch{place=null}
 if(!place||!place.name)return{title:'تفاصيل المكان | يلا نخرج',robots:{index:false,follow:false}};
 const catAr=`${typeLabel(place.category,place.categories)} في شبين الكوم`;
 const title=`${place.name} — ${catAr} | يلا نخرج`;
 const rawDesc=(place.description||'').trim().replace(/\s+/g,' ');
 const description=(`${place.name} — ${catAr}${place.address?`، ${place.address}`:''}. ${rawDesc||'شوف الصور والمواعيد ورقم التواصل على يلا نخرج.'}`).replace(/\s+/g,' ').slice(0,160);
 const hasImg=(place.imageCount??place.image_count??0)>0;
 const img=`${SITE}/api/places/${place.id}/image?n=0&v=2`;
 return{title,description,alternates:{canonical:`/catalog/${place.id}`},openGraph:{type:'website',locale:'ar_EG',url:`/catalog/${place.id}`,siteName:'يلا نخرج',title,description,...(hasImg?{images:[{url:img,alt:`صورة ${place.name}` }]}:{})},twitter:{card:'summary_large_image',title,description,...(hasImg?{images:[img]}:{})}};
}
type Place={id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string;description:string;phone?:string;hours?:string;latitude?:number|null;longitude?:number|null;image_count?:number;imageCount?:number;video_url?:string;facebook_url?:string;instagram_url?:string;website_url?:string;opening_hours?:OpeningHours;openingHours?:OpeningHours;menu_items?:{name:string;price:string;description?:string}[];menuItems?:{name:string;price:string;description?:string}[];branches?:{name:string;address:string}[];offers?:{title:string;description:string;starts_on:string;ends_on:string}[];amenities?:string[]|null;categories?:('restaurant'|'cafe'|'entertainment')[]|null};
const AR_COUNT=['٠','١','٢','٣','٤'];
function CategoryIcon({category,size=18}:{category:Place['category'];size?:number}){
 return category==='restaurant'?<UtensilsCrossed size={size}/>:category==='cafe'?<Coffee size={size}/>:<Gamepad2 size={size}/>;
}
function CardTitle({icon:Icon,children}:{icon:React.ComponentType<{size?:number}>;children:React.ReactNode}){
 return <h2 className="pd-card-title"><span>{children}</span><span className="pd-title-icon"><Icon size={20}/></span></h2>;
}
const AMENITY_ICONS:Record<string,LucideIcon>={wifi:Wifi,outdoor:Sun,indoor:Armchair,work:Laptop,delivery:Bike,cards:CreditCard,open24:Clock3,family:Users,screens:Tv,parking:Car,specialty:Coffee,shisha:Flame,reservations:CalendarCheck};

export default async function CatalogDetail({params}:{params:Promise<{id:string}>}){
 const id=z.string().uuid().safeParse((await params).id);
 if(!id.success)notFound();
 if(!catalogEnabled())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-empty"><h1>الدليل الحقيقي لسه تحت التجهيز</h1><p>الأماكن المراجَعة هتظهر بعد تجهيز الدليل وتفعيله.</p><Link href="/catalog">الرجوع للدليل</Link></div></div></main></>;
 let place:Place|null;
 try{place=await catalogDetail(id.data) as Place|null}catch{console.error('Catalog detail unavailable');return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-empty"><h1>التفاصيل غير متاحة حاليًا</h1><p>جرّب تاني في وقت لاحق.</p><Link href="/catalog">الرجوع للدليل</Link></div></div></main></>}
 if(!place)notFound();

 const imageCount=Math.min(4,Math.max(0,Math.floor(place.imageCount??place.image_count??0)));
 const publishedMedia=await getPublishedMedia(place.id);
 const hasCoords=typeof place.latitude==='number'&&typeof place.longitude==='number';
 const telHref=place.phone?`tel:${place.phone.replace(/[^\d+]/g,'')}`:null;
 // The prefilled message is the owner's only proof that the customer came from us.
 const waLink=whatsappLink(place.phone,`أهلاً، وصلت لمكانكم من يلا نخرج: ${place.name}`);
 const amenities=resolveAmenities(place.amenities,place.description);
 const openingHours=place.openingHours??place.opening_hours??null;
 const openStatus=computeOpenStatus(openingHours);
 const DAY_NAMES_AR:Record<number,string>={1:'الاثنين',2:'الثلاثاء',3:'الأربعاء',4:'الخميس',5:'الجمعة',6:'السبت',7:'الأحد'};
 const fmtArHour=(v?:string)=>{if(!v)return '';if(v==='24:00')return '12:00 ص';const [h,m]=v.split(':').map(Number);return `${h%12===0?12:h%12}:${String(m).padStart(2,'0')} ${h>=12?'م':'ص'}`};
 const todayIso=({'Mon':1,'Tue':2,'Wed':3,'Thu':4,'Fri':5,'Sat':6,'Sun':7} as Record<string,number>)[new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Cairo',weekday:'short'}).format(new Date())]??1;
 const weeklyRows=openingHours?[1,2,3,4,5,6,7].map(d=>{const allowed=(openingHours.days??[]).filter(x=>x>=1&&x<=7);const isOpenDay=openingHours.always24===true||allowed.length===0||allowed.includes(d);return{day:d,name:DAY_NAMES_AR[d],range:openingHours.always24?'مفتوح ٢٤ ساعة':isOpenDay?`${fmtArHour(openingHours.from)} - ${fmtArHour(openingHours.to)}`:'مغلق',isToday:d===todayIso}}):[];
 const todayRange=weeklyRows.find(r=>r.isToday)?.range??'';
 const localNow=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date());
 const videoId=extractYouTubeId(place.video_url);
 const videoLink=classifyVideoUrl(place.video_url);
 const ldCatAr=place.category==='restaurant'?'مطعم':place.category==='cafe'?'كافيه':'مكان ترفيه';
 const ldDayNames:Record<number,string>={1:'Monday',2:'Tuesday',3:'Wednesday',4:'Thursday',5:'Friday',6:'Saturday',7:'Sunday'};
 const ldHours=openingHours?(()=>{
   const norm=(v?:string)=>v==='24:00'?'23:59':v;
   if(openingHours.always24)return[1,2,3,4,5,6,7].map(d=>({'@type':'OpeningHoursSpecification',dayOfWeek:ldDayNames[d],opens:'00:00',closes:'23:59'}));
   const from=norm(openingHours.from),to=norm(openingHours.to);
   if(!from||!to)return undefined;
   const days=(openingHours.days??[]).filter(x=>x>=1&&x<=7);
   const list=days.length?days:[1,2,3,4,5,6,7];
   return list.map(d=>({'@type':'OpeningHoursSpecification',dayOfWeek:ldDayNames[d],opens:from,closes:to}));
 })():undefined;
 const placeLd={'@context':'https://schema.org','@type':(place.categories?.length?place.categories:[place.category]).map(businessType),name:place.name,description:place.description||undefined,image:imageCount>0?Array.from({length:Math.min(4,imageCount)},(_,i)=>`https://yalla-nakhrog.vercel.app/api/places/${place.id}/image?n=${i}&v=2`):undefined,url:`https://yalla-nakhrog.vercel.app/catalog/${place.id}`,telephone:place.phone||undefined,servesCuisine:ldCatAr,address:{'@type':'PostalAddress',streetAddress:place.address||undefined,addressLocality:'شبين الكوم',addressRegion:'المنوفية',addressCountry:'EG'},...(hasCoords?{geo:{'@type':'GeoCoordinates',latitude:place.latitude as number,longitude:place.longitude as number}}:{}),...(ldHours?{openingHoursSpecification:ldHours}:{}),...(place.facebook_url||place.instagram_url||place.website_url?{sameAs:[place.facebook_url,place.instagram_url,place.website_url].filter(Boolean) as string[]}:{}),...(hasCoords?{hasMap:`https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`}:{})};
 const menuItems=place.menuItems??place.menu_items??[];
 // منيو كامل مرفوع كصورة أو PDF (لو موجود) — بيتعرض قبل الأصناف.
 let menuFile:{url:string;kind:'image'|'pdf'}|null=null;
 try{menuFile=await readPlaceMenuFile(place.id)}catch{menuFile=null}
 let verified=false;try{verified=await readPlaceVerified(place.id)}catch{verified=false}
 const branches=place.branches??[];
 const todayCairo=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo'}).format(new Date());
 const activeOffers=(place.offers??[]).filter(o=>typeof o.starts_on==='string'&&typeof o.ends_on==='string'&&o.starts_on<=todayCairo&&todayCairo<=o.ends_on);
 const socials=[{label:'فيسبوك',href:place.facebook_url,Icon:Facebook},{label:'انستجرام',href:place.instagram_url,Icon:Instagram},{label:'الموقع الإلكتروني',href:place.website_url,Icon:Globe}].filter(s=>typeof s.href==='string'&&/^https?:\/\//i.test(s.href));
 const paragraphs=place.description.split(/\n+/).map(text=>text.trim()).filter(Boolean);

 // Suggested places: real published places only — same category first, then
 // any other published place. A failure here never breaks the place itself.
 let suggested:SuggestedPlace[]=[];
 try{
  const normalize=(rows:unknown):SuggestedPlace[]=>{
   const out:SuggestedPlace[]=[];
   for(const row of Array.isArray(rows)?rows:[]){
    const p=row as Record<string,unknown>;
    const cat=String(p.category??'');
    if(typeof p.id!=='string'||!p.id||p.id===place.id||!(cat in CATEGORY_LABELS))continue;
    out.push({id:p.id,name:String(p.name??''),category:cat as SuggestedPlace['category'],address:String(p.address??''),description:String(p.description??''),phone:typeof p.phone==='string'&&p.phone.trim()?p.phone:undefined,imageCount:Number(p.imageCount??p.image_count??0)||0,openingHours:(p.openingHours??p.opening_hours??null) as SuggestedPlace['openingHours'],latitude:(typeof p.latitude==='number'?p.latitude:null),longitude:(typeof p.longitude==='number'?p.longitude:null)});
   }
   return out;
  };
  suggested=normalize(await searchCatalog('',place.category,0)).slice(0,3);
  if(suggested.length<3){
   const seen=new Set(suggested.map(p=>p.id));
   for(const p of normalize(await searchCatalog('','',0))){if(suggested.length>=3)break;if(!seen.has(p.id)){suggested.push(p);seen.add(p.id)}}
  }
 }catch{console.error('Suggested places unavailable');suggested=[]}

 // Visitor reviews: real submitted rows only; any failure degrades to the
 // empty state and never breaks the place itself.
 let reviewsData:Awaited<ReturnType<typeof readPlaceReviews>>={average:null,count:0,reviews:[]};
 try{reviewsData=await readPlaceReviews(place.id)}catch{console.error('Place reviews unavailable')}
 // Star ratings in search results only ever reflect real submitted reviews.
 const ratingLd=reviewsData.count>0&&typeof reviewsData.average==='number'?{'@type':'AggregateRating',ratingValue:Number(reviewsData.average.toFixed(2)),reviewCount:reviewsData.count,bestRating:5,worstRating:1}:null;
 // Individual reviews go in too: Google can quote them under the result.
 const reviewLd=reviewsData.reviews.slice(0,5).map(r=>({'@type':'Review',author:{'@type':'Person',name:r.author_name},reviewRating:{'@type':'Rating',ratingValue:r.rating,bestRating:5,worstRating:1},...(r.comment?{reviewBody:r.comment}:{}),...(r.created_at?{datePublished:r.created_at.slice(0,10)}:{})}));
 const placeLdFinal={...placeLd,...(ratingLd?{aggregateRating:ratingLd}:{}),...(reviewLd.length?{review:reviewLd}:{})};
 const trailLd=breadcrumbLd([{name:'الرئيسية',path:'/'},{name:'دليل الأماكن',path:'/catalog'},{name:place.name,path:`/catalog/${place.id}`}]);

 return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap">
  <div className="pd-cover-bleed"><div className="pd-cover-wrap">
   <div className="pd-cover">
    {imageCount>0?<img className="pd-cover-photo" src={`/api/places/${place.id}/image?n=0&v=2&w=1400`} alt={`صورة ${place.name}`} width={1600} height={700}/>:<span className={`reviewed-placeholder-${place.category} pd-cover-fallback`} style={{background:fallbackBackground(place.category,place.id)}} role="img" aria-label="صورة توضيحية للمكان"><CategoryIcon category={place.category} size={72}/><span className="sug-fallback-word" aria-hidden="true">{CATEGORY_LABELS[place.category]}</span></span>}
   </div>
   <span className="pd-cover-avatar" aria-hidden="true">{imageCount>0?<img src={`/api/places/${place.id}/image?n=0&v=2&w=160`} alt="" loading="lazy" width={92} height={92}/>:<CategoryIcon category={place.category} size={38}/>}</span>
   <div className="pd-cover-text">
    <h1>{place.name}{verified?<span className="pd-verified" title="مكان موثّق — الملكية متأكدة من صاحب المكان"><svg viewBox="0 0 22 22" width="18" height="18" aria-hidden="true"><path d="M11.0 0.0 L13.3 2.4 L16.5 1.5 L17.3 4.7 L20.5 5.5 L19.6 8.7 L22.0 11.0 L19.6 13.3 L20.5 16.5 L17.3 17.3 L16.5 20.5 L13.3 19.6 L11.0 22.0 L8.7 19.6 L5.5 20.5 L4.7 17.3 L1.5 16.5 L2.4 13.3 L0.0 11.0 L2.4 8.7 L1.5 5.5 L4.7 4.7 L5.5 1.5 L8.7 2.4 Z" fill="#1877F2"/><path d="M6.6 11.3l3 3 5.8-6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>:null}</h1>
    <p><CategoryIcon category={place.category} size={17}/>{typeLabel(place.category,place.categories)} · شبين الكوم</p>
    {verified?null:<a className="pd-owner-link" href="#pd-claim">أنت صاحب المكان؟ وثّق مكانك</a>}
   </div>
   <div className="pd-cover-ctas">
    {telHref&&<a className="pd-cover-cta" href={telHref} data-place-event="call"><Phone size={18}/> اتصل الآن</a>}
    <PlaceBooking placeId={place.id} placeName={place.name} phone={place.phone??null} menuFile={menuFile} menu={menuItems.map(m=>({name:m.name,price:m.price,description:m.description,section:(m as {section?:string}).section}))}/>
    <PlaceActionBeacon placeId={place.id}/><PlaceChat placeId={place.id} placeName={place.name} category={place.category} imageCount={imageCount} phone={place.phone??null}/>
   </div>
  </div></div>
  <PlaceDetailTabs
   placeId={place.id}
   placeName={place.name}
   hasCoords={hasCoords}
   reviewsCount={reviewsData.count}
   reviewsData={reviewsData}
   hasMenu={menuItems.length>0||Boolean(publishedMedia.menuMime)}
   profileMain={<>
    <div id="pd-claim"><ClaimPlace placeId={place.id} placeName={place.name}/></div>
    <section className="pd-card" id="pd-profile">
     <CardTitle icon={BookOpenText}>تفاصيل عنا</CardTitle>
     {paragraphs.length?paragraphs.map((text,i)=><p key={i} className="pd-about-text">{text}</p>):<p className="pd-muted">الوصف غير متاح حاليًا لهذا المكان.</p>}
    </section>

    {hasCoords&&<section className="pd-card" id="pd-location">
     <CardTitle icon={MapPin}>اللوكيشن</CardTitle>
     <div className="pd-map">
      <CatalogMap places={[{id:place.id,name:place.name,address:place.address,category:place.category,phone:place.phone??null,hours:place.hours??null,latitude:place.latitude,longitude:place.longitude,imageCount}]}/>
     </div>
     <div className="pd-map-foot">
      <span className="pd-map-address"><MapPin size={16}/>{place.address||'العنوان غير متاح حاليًا'}</span>
      <a className="pd-directions" data-place-event="directions" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${place.latitude},${place.longitude}`)}`} target="_blank" rel="noreferrer">الاتجاهات <Navigation size={16}/></a>
     </div>
    </section>}

    {amenities.length>0&&<section className="pd-card" aria-label="مزايا المكان">
     <CardTitle icon={Sparkles}>مزايا إضافية</CardTitle>
     <div className="pd-amenities">{amenities.map(a=>{const Icon=AMENITY_ICONS[a.id]??Sparkles;return <span key={a.id} className="pd-amenity-chip"><Icon size={16}/>{a.label}</span>})}</div>
     <p className="pd-muted pd-amenities-note">المزايا دي اختارها صاحب المكان بنفسه من قائمة المزايا.</p>
    </section>}

    {activeOffers.length>0&&<section className="pd-card" aria-label="عروض المكان">
     <CardTitle icon={BadgePercent}>العروض الحالية</CardTitle>
     <ul className="pd-offers">{activeOffers.map((o,i)=>(
      <li key={i} className="pd-offer">
       <strong>{o.title}</strong>
       {o.description&&<p>{o.description}</p>}
       <small>ساري من <span dir="ltr">{o.starts_on}</span> إلى <span dir="ltr">{o.ends_on}</span></small>
      </li>))}
     </ul>
    </section>}

    <section className="pd-card" aria-label="تصنيف المكان">
     <CardTitle icon={LayoutGrid}>التصنيف</CardTitle>
     <div className="pd-category-row"><span className="pd-category-badge" aria-hidden="true"><CategoryIcon category={place.category} size={22}/></span><span>{typeLabel(place.category,place.categories)}</span></div>
    </section>

    {branches.length>0&&<section className="pd-card" aria-label="فروع المكان">
     <CardTitle icon={Store}>الفروع</CardTitle>
     <ul className="pd-branches">{branches.map((b,i)=>(
      <li key={i} className="pd-branch">
       <span className="pd-branch-text"><strong>{b.name}</strong><small>{b.address}</small></span>
       <a className="pd-branch-dir" data-place-event="directions" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.address)}`} target="_blank" rel="noreferrer"><Navigation size={16}/> الاتجاهات</a>
      </li>))}
     </ul>
    </section>}
   </>}
   profileSide={<>
    {(openingHours||place.hours)&&<section className="pd-card" aria-label="حالة المكان وساعات العمل">
     <div className="pd-status-head">
      <span className="pd-title-icon"><Clock3 size={20}/></span>
      {openingHours&&openStatus.state!=='unknown'?<strong className={`pd-status-word ${openStatus.state==='closed'?'pd-status-closed':'pd-status-open'}`}>{openStatus.state==='closed'?'مغلق':openStatus.state==='always'?'مفتوح ٢٤ ساعة':'مفتوح'}</strong>:<strong className="pd-status-word">ساعات العمل</strong>}
     </div>
     {openingHours?<>
      <p className="pd-status-today">ساعات العمل لهذا اليوم: <b>{todayRange}</b></p>
      <details className="pd-week">
       <summary>عرض ساعات الأسبوع</summary>
       <ul className="pd-week-list">{weeklyRows.map(r=><li key={r.day} className={`pd-week-row${r.isToday?' is-today':''}${r.range==='مغلق'?' is-closed':''}`}><span>{r.name}{r.isToday?' (اليوم)':''}</span><span dir="ltr">{r.range}</span></li>)}</ul>
      </details>
      <p className="pd-local-time">الوقت الآن بتوقيت القاهرة: <span dir="ltr">{localNow}</span></p>
     </>:<p className="pd-hours">{place.hours}</p>}
    </section>}

    {imageCount>0&&<section className="pd-card catalog-detail-gallery" aria-label="معرض صور المكان">
     <CardTitle icon={Images}>معرض الصور</CardTitle>
     <PlaceGallery placeId={place.id} name={place.name} count={imageCount} variant="grid"/>
    </section>}

    {publishedMedia.video&&<section className="pd-card" aria-label="فيديو المكان"><CardTitle icon={Video}>شاهد الفيديو</CardTitle><video className="pd-video-file" controls playsInline preload="metadata" poster={imageCount>0?`/api/places/${place.id}/image?n=0&v=2&w=640`:undefined} src={`/api/places/${place.id}/video`}/></section>}{videoLink?.kind==='direct'&&<section className="pd-card" aria-label="فيديو المكان"><CardTitle icon={Video}>شاهد الفيديو</CardTitle><video className="pd-video-file" controls playsInline preload="metadata" poster={imageCount>0?`/api/places/${place.id}/image?n=0&v=2&w=640`:undefined} src={videoLink.url}/></section>}{videoLink?.kind==='vimeo'&&<section className="pd-card" aria-label="فيديو المكان"><CardTitle icon={Video}>شاهد الفيديو</CardTitle><div className="pd-video"><iframe src={vimeoEmbedUrl(videoLink.id)} title={`فيديو ${place.name}`} loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/></div></section>}{videoId&&<section className="pd-card" aria-label="فيديو المكان">
     <CardTitle icon={Video}>شاهد الفيديو</CardTitle>
     <div className="pd-video"><iframe src={youtubeEmbedUrl(videoId)} title={`فيديو ${place.name}`} loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/></div>
    </section>}

    

    {socials.length>0&&<section className="pd-card">
     <CardTitle icon={AtSign}>تابعنا على</CardTitle>
     <div className="pd-socials">{socials.map(s=>{const Icon=s.Icon;return <a key={s.label} href={s.href} target="_blank" rel="noreferrer noopener" aria-label={`${place.name} على ${s.label}`}><Icon size={20}/>{s.label}</a>})}</div>
    </section>}

    <section className="pd-card" aria-label="ملاحظات">
     <CardTitle icon={ClipboardList}>ملاحظات</CardTitle>
     <p className="pd-note">المعلومات المعروضة هي البيانات التي أرسلها صاحب المكان وراجعها الفريق ونشرها في دليل يلا نخرج. التقييمات مكتوبة من الزوار كما هي.</p>
    </section>

    <section className="pd-card" aria-label="المنطقة">
     <CardTitle icon={MapPin}>المنطقة</CardTitle>
     <div className="pd-region-row"><span className="pd-region-badge" aria-hidden="true"><MapPin size={20}/></span><span>شبين الكوم</span></div>
    </section>

    <section className="pd-card" aria-label="المسؤول عن المكان">
     <CardTitle icon={Store}>المسؤول</CardTitle>
     <div className="pd-owner-row"><span className="pd-owner-badge" aria-hidden="true"><Store size={20}/></span><span className="pd-owner-text"><strong>صاحب المكان</strong><small>للتواصل معه استخدم زر «ابعت رسالة» أعلى الصفحة</small></span></div>
    </section>

    <section className="pd-card pd-reviewed">
     <CardTitle icon={ShieldCheck}>تمت مراجعته ونشره</CardTitle>
     <p>البيانات كما أرسلها صاحب المكان، وراجعها مدير الموقع ووافق على نشرها في دليل يلا نخرج. لا يظهر أي مكان للعامة قبل المراجعة.</p>
    </section>
   </>}
   menu={(menuItems.length>0||publishedMedia.menuMime||menuFile)?<section className="pd-card" id="pd-menu" aria-label="منيو المكان">
     <CardTitle icon={ClipboardList}>المنيو</CardTitle>
     {menuFile&&(menuFile.kind==='pdf'
       ?<a className="pd-menu-file" href={menuFile.url} target="_blank" rel="noopener noreferrer nofollow">افتح المنيو كامل (PDF)</a>
       :<a className="pd-menu-file" href={menuFile.url} target="_blank" rel="noopener noreferrer nofollow"><img src={menuFile.url} alt={`منيو ${place.name}`} loading="lazy" style={{width:'100%',height:'auto',borderRadius:12}}/></a>)}{publishedMedia.menuMime&&<div className="pd-menu-file">{publishedMedia.menuMime==='application/pdf'?<iframe className="pd-menu-frame" title="ملف منيو المكان" src={`/api/places/${place.id}/menu-file`}/>:<img className="pd-menu-img" src={`/api/places/${place.id}/menu-file`} alt="منيو المكان"/>}<a className="pd-menu-file-link" href={`/api/places/${place.id}/menu-file`} target="_blank" rel="noreferrer">فتح ملف المنيو</a></div>}
     {menuItems.length>0&&(()=>{const groups:Record<string,typeof menuItems>={};menuItems.forEach(m=>{const sec=(((m as {section?:string}).section)||'').trim()||'المنيو';(groups[sec]=groups[sec]||[]).push(m)});const keys=Object.keys(groups);return <div className="pd-menu-list">{keys.map(sec=><div key={sec}>{keys.length>1&&<h4 className="pd-menu-section">{sec}</h4>}<ul className="pd-menu-plain">{groups[sec].map((item,i)=>(
      <li key={i} className="pd-menu-item">
       <span className="pd-menu-text">{(item as {image?:string|null}).image?<img className="pd-menu-thumb" src={(item as {image?:string}).image as string} alt="" width={44} height={44} loading="lazy"/>:null}<span><strong>{item.name}</strong>{item.description&&<small>{item.description}</small>}</span></span>
       <span className="pd-menu-price">{item.price}</span>
      </li>))}</ul></div>)}</div>})()}
     <p className="pd-muted pd-amenities-note">الأسعار والأصناف كما أرسلها صاحب المكان.</p>
    </section>:<section className="pd-card" id="pd-menu" aria-label="منيو المكان">
     <CardTitle icon={ClipboardList}>المنيو</CardTitle>
     <p className="pd-muted">لسه مفيش منيو مضاف للمكان ده — هيظهر هنا أول ما صاحب المكان يضيفه.</p>
    </section>}
  />

{suggested.length>0&&<section className="pd-suggested" aria-label="أماكن مقترحة لك">
   <div className="yg-chapter-head"><h2>أماكن مقترحة لك</h2><span className="yg-rule"/></div>
   <SuggestedPlaces places={suggested}/>
  </section>}

 </div><script type="application/ld+json" dangerouslySetInnerHTML={{__html:ldJson(placeLdFinal)}}/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:ldJson(trailLd)}}/></main></>;
}
