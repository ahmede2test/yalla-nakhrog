import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Armchair,ArrowRight,AtSign,BadgeCheck,BadgePercent,Bike,BookOpenText,Camera,Car,ClipboardList,Clock3,Coffee,CreditCard,Facebook,Gamepad2,Globe,Images,Instagram,Laptop,LayoutGrid,MapPin,MessageCircle,Navigation,Phone,ShieldCheck,Sparkles,Star,Store,Sun,Tv,Users,UtensilsCrossed,Video,Wifi,type LucideIcon} from 'lucide-react';
import {detectAmenities,whatsappLink} from '@/lib/amenities';
import {computeOpenStatus,describeOpeningHours,type OpeningHours} from '@/lib/opening-hours';
import {extractYouTubeId,youtubeEmbedUrl} from '@/lib/video';
import PlaceReportButton from '@/components/PlaceReportButton';
import PlaceReviews from '@/components/PlaceReviews';
import {readPlaceReviews} from '@/lib/server/place-reviews';
import SiteHeader from '@/components/SiteHeader';
import {FavoriteButton} from '@/components/CatalogFavorites';
import CatalogMap from '@/components/CatalogMap';
import PlaceGallery from '@/components/PlaceGallery';
import SuggestedPlaces,{CATEGORY_LABELS} from '@/components/SuggestedPlaces';
import ShareButton from '@/components/ShareButton';
import type {SuggestedPlace} from '@/components/SuggestedPlaces';
import {catalogDetail,catalogEnabled,searchCatalog} from '@/lib/server/catalog';
import {z} from 'zod';

export const dynamic='force-dynamic';
export const runtime='nodejs';
// Keep unpublished material and the prelaunch directory out of search engines.
export const metadata:Metadata={title:'تفاصيل المكان | يلا نخرج',robots:{index:false,follow:false}};
type Place={id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string;description:string;phone?:string;hours?:string;latitude?:number|null;longitude?:number|null;image_count?:number;imageCount?:number;video_url?:string;facebook_url?:string;instagram_url?:string;website_url?:string;opening_hours?:OpeningHours;openingHours?:OpeningHours;menu_items?:{name:string;price:string;description?:string}[];menuItems?:{name:string;price:string;description?:string}[];branches?:{name:string;address:string}[];offers?:{title:string;description:string;starts_on:string;ends_on:string}[]};
const AR_COUNT=['٠','١','٢','٣','٤'];
function CategoryIcon({category,size=18}:{category:Place['category'];size?:number}){
 return category==='restaurant'?<UtensilsCrossed size={size}/>:category==='cafe'?<Coffee size={size}/>:<Gamepad2 size={size}/>;
}
function CardTitle({icon:Icon,children}:{icon:React.ComponentType<{size?:number}>;children:React.ReactNode}){
 return <h2 className="pd-card-title"><span>{children}</span><span className="pd-title-icon"><Icon size={20}/></span></h2>;
}
const AMENITY_ICONS:Record<string,LucideIcon>={wifi:Wifi,outdoor:Sun,indoor:Armchair,work:Laptop,delivery:Bike,cards:CreditCard,open24:Clock3,family:Users,screens:Tv,parking:Car,specialty:Coffee};

export default async function CatalogDetail({params}:{params:Promise<{id:string}>}){
 const id=z.string().uuid().safeParse((await params).id);
 if(!id.success)notFound();
 if(!catalogEnabled())return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-empty"><h1>الدليل الحقيقي لسه تحت التجهيز</h1><p>الأماكن المراجَعة هتظهر بعد تجهيز الدليل وتفعيله.</p><Link href="/catalog">الرجوع للدليل <ArrowRight size={17}/></Link></div></div></main></>;
 let place:Place|null;
 try{place=await catalogDetail(id.data) as Place|null}catch{console.error('Catalog detail unavailable');return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap"><div className="catalog-empty"><h1>التفاصيل غير متاحة حاليًا</h1><p>جرّب تاني في وقت لاحق.</p><Link href="/catalog">الرجوع للدليل <ArrowRight size={17}/></Link></div></div></main></>}
 if(!place)notFound();

 const imageCount=Math.min(4,Math.max(0,Math.floor(place.imageCount??place.image_count??0)));
 const hasCoords=typeof place.latitude==='number'&&typeof place.longitude==='number';
 const telHref=place.phone?`tel:${place.phone.replace(/[^\d+]/g,'')}`:null;
 const waLink=whatsappLink(place.phone);
 const directionsHref=hasCoords?`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${place.latitude},${place.longitude}`)}`:null;
 const amenities=detectAmenities(place.description);
 const openingHours=place.openingHours??place.opening_hours??null;
 const openStatus=computeOpenStatus(openingHours);
 const structuredHours=describeOpeningHours(openingHours);
 const videoId=extractYouTubeId(place.video_url);
 const menuItems=place.menuItems??place.menu_items??[];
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
    out.push({id:p.id,name:String(p.name??''),category:cat as SuggestedPlace['category'],address:String(p.address??''),description:String(p.description??''),phone:typeof p.phone==='string'&&p.phone.trim()?p.phone:undefined,imageCount:Number(p.imageCount??p.image_count??0)||0,openingHours:(p.openingHours??p.opening_hours??null) as SuggestedPlace['openingHours']});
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

 return <><SiteHeader realCatalog/><main className="catalog-page"><div className="catalog-wrap">
  <Link className="catalog-back" href="/catalog"><ArrowRight size={17}/> كل الأماكن</Link>
  <div className="pd-layout">
   <div className="pd-main">
    <header className="pd-head pd-card">
     {imageCount>0&&<div className="pd-cover"><img src={`/api/places/${place.id}/image?n=0`} alt={`صورة ${place.name}`} width={1200} height={600}/><span className="pd-cover-count"><Images size={15}/> {AR_COUNT[imageCount]} صور منشورة</span></div>}
     {imageCount>0&&<span className="pd-cover-avatar" aria-hidden="true"><img src={`/api/places/${place.id}/image?n=0`} alt="" loading="lazy"/></span>}
     <div className="pd-head-tags">
      <span className="catalog-kicker"><ShieldCheck size={17}/> مكان تمت مراجعته</span>
      <span className="pd-tag"><CategoryIcon category={place.category} size={15}/>{CATEGORY_LABELS[place.category]}</span>
      {openStatus.state!=='unknown'&&<span className={`pd-open-chip${openStatus.state==='closed'?' is-closed':''}`}><Clock3 size={15}/>{openStatus.label}</span>}
     </div>
     <h1>{place.name}</h1>
     <p className="catalog-detail-address"><MapPin size={18}/>{place.address||'العنوان غير متاح حاليًا'}</p>
     <div className="pd-head-actions">
      <FavoriteButton id={place.id}/><ShareButton name={place.name}/>
      {telHref&&<a className="pd-call-btn" href={telHref}><Phone size={17}/> اتصل بالمكان</a>}
      {waLink&&<a className="pd-whatsapp-btn" href={waLink} target="_blank" rel="noreferrer"><MessageCircle size={17}/> واتساب</a>}
      {directionsHref&&<a className="pd-dir-btn" href={directionsHref} target="_blank" rel="noreferrer"><Navigation size={17}/> الاتجاهات</a>}
      <a className="pd-dir-btn pd-review-cta" href="#pd-reviews"><Star size={17}/> اكتب تقييم</a>
      <PlaceReportButton placeId={place.id} placeName={place.name}/>
     </div>
     <nav className="pd-tabs" aria-label="أقسام صفحة المكان">
      <a href="#pd-profile">البروفايل</a>
      {menuItems.length>0&&<a href="#pd-menu">المنيو</a>}
      <a href="#pd-reviews">التقييمات</a>
     </nav>
    </header>

    {imageCount>0&&<section className="pd-card catalog-detail-gallery" aria-label="معرض صور المكان">
     <CardTitle icon={Images}>معرض الصور</CardTitle>
     <PlaceGallery placeId={place.id} name={place.name} count={imageCount}/>
    </section>}

    {videoId&&<section className="pd-card" aria-label="فيديو المكان">
     <CardTitle icon={Video}>شاهد الفيديو</CardTitle>
     <div className="pd-video"><iframe src={youtubeEmbedUrl(videoId)} title={`فيديو ${place.name}`} loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/></div>
    </section>}

    <section className="pd-card" id="pd-profile">
     <CardTitle icon={BookOpenText}>تفاصيل عنا</CardTitle>
     {paragraphs.length?paragraphs.map((text,i)=><p key={i} className="pd-about-text">{text}</p>):<p className="pd-muted">الوصف غير متاح حاليًا لهذا المكان.</p>}
    </section>

    {amenities.length>0&&<section className="pd-card" aria-label="مزايا المكان">
     <CardTitle icon={Sparkles}>مزايا إضافية</CardTitle>
     <div className="pd-amenities">{amenities.map(a=>{const Icon=AMENITY_ICONS[a.id]??Sparkles;return <span key={a.id} className="pd-amenity-chip"><Icon size={16}/>{a.label}</span>})}</div>
     <p className="pd-muted pd-amenities-note">المزايا دي مذكورة في الوصف اللي كتبه صاحب المكان.</p>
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

    {menuItems.length>0&&<section className="pd-card" id="pd-menu" aria-label="منيو المكان">
     <CardTitle icon={ClipboardList}>المنيو</CardTitle>
     <ul className="pd-menu-list">{menuItems.map((item,i)=>(
      <li key={i} className="pd-menu-item">
       <span className="pd-menu-text"><strong>{item.name}</strong>{item.description&&<small>{item.description}</small>}</span>
       <span className="pd-menu-price">{item.price}</span>
      </li>))}
     </ul>
     <p className="pd-muted pd-amenities-note">الأسعار والأصناف كما أرسلها صاحب المكان.</p>
    </section>}

    {hasCoords&&<section className="pd-card">
     <CardTitle icon={MapPin}>الموقع على الخريطة</CardTitle>
     <div className="pd-map">
      <CatalogMap places={[{id:place.id,name:place.name,address:place.address,category:place.category,phone:place.phone??null,hours:place.hours??null,latitude:place.latitude,longitude:place.longitude,imageCount}]}/>
     </div>
     <div className="pd-map-foot">
      <span className="pd-map-address"><MapPin size={16}/>{place.address||'العنوان غير متاح حاليًا'}</span>
      <a className="pd-directions" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${place.latitude},${place.longitude}`)}`} target="_blank" rel="noreferrer">الاتجاهات <Navigation size={16}/></a>
     </div>
    </section>}

    {branches.length>0&&<section className="pd-card" aria-label="فروع المكان">
     <CardTitle icon={Store}>الفروع</CardTitle>
     <ul className="pd-branches">{branches.map((b,i)=>(
      <li key={i} className="pd-branch">
       <span className="pd-branch-text"><strong>{b.name}</strong><small>{b.address}</small></span>
       <a className="pd-branch-dir" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.address)}`} target="_blank" rel="noreferrer"><Navigation size={16}/> الاتجاهات</a>
      </li>))}
     </ul>
    </section>}

    <PlaceReviews placeId={place.id} data={reviewsData}/>

    <p className="pd-note">المعلومات المعروضة هي البيانات التي أرسلها صاحب المكان وراجعها الفريق ونشرها في دليل يلا نخرج. التقييمات مكتوبة من الزوار كما هي.</p>
   </div>

   <aside className="pd-side">
    <section className="pd-card">
     <CardTitle icon={Clock3}>ساعات العمل</CardTitle>
     {place.hours?<p className="pd-hours">{place.hours}</p>:<p className="pd-muted">لم تُضف مواعيد العمل بعد.</p>}
     {structuredHours&&<p className="pd-muted pd-hours-structured">{structuredHours}{openStatus.state!=='unknown'&&<> · <strong>{openStatus.label}</strong></>}</p>}
    </section>

    <section className="pd-card">
     <CardTitle icon={Phone}>تواصل مع المكان</CardTitle>
     {place.phone?<>
      <p className="pd-phone" dir="ltr"><a href={telHref??undefined}>{place.phone}</a></p>
      {telHref&&<a className="pd-call-btn pd-call-block" href={telHref}><Phone size={17}/> اتصال بالمكان</a>}
      {waLink&&<a className="pd-whatsapp-btn pd-call-block" href={waLink} target="_blank" rel="noreferrer"><MessageCircle size={17}/> كلمنا واتساب</a>}
     </>:<p className="pd-muted">رقم الهاتف غير متاح حاليًا.</p>}
     {place.address&&<p className="pd-side-address"><MapPin size={16}/> {place.address}</p>}
    </section>

    {socials.length>0&&<section className="pd-card">
     <CardTitle icon={AtSign}>تابعنا على</CardTitle>
     <div className="pd-socials">{socials.map(s=>{const Icon=s.Icon;return <a key={s.label} href={s.href} target="_blank" rel="noreferrer noopener" aria-label={`${place.name} على ${s.label}`}><Icon size={20}/>{s.label}</a>})}</div>
    </section>}

    <section className="pd-card">
     <CardTitle icon={LayoutGrid}>التصنيف والمنطقة</CardTitle>
     <div className="pd-tags">
      <span className="pd-tag"><CategoryIcon category={place.category} size={16}/>{CATEGORY_LABELS[place.category]}</span>
      <span className="pd-tag"><MapPin size={16}/> شبين الكوم</span>
     </div>
    </section>

    {(imageCount>0||hasCoords||place.phone)&&<section className="pd-card">
     <CardTitle icon={BadgeCheck}>معلومات سريعة</CardTitle>
     <ul className="pd-quick">
      {imageCount>0&&<li><Camera size={18}/><span>صور منشورة لهذا المكان ({AR_COUNT[imageCount]})</span></li>}
      {hasCoords&&<li><MapPin size={18}/><span>موقعه محدد على الخريطة</span></li>}
      {place.phone&&<li><Phone size={18}/><span>رقم هاتف متاح للتواصل</span></li>}
     </ul>
    </section>}

    <section className="pd-card pd-reviewed">
     <CardTitle icon={ShieldCheck}>تمت مراجعته ونشره</CardTitle>
     <p>البيانات كما أرسلها صاحب المكان، وراجعها مدير الموقع ووافق على نشرها في دليل يلا نخرج. لا يظهر أي مكان للعامة قبل المراجعة.</p>
    </section>
   </aside>
  </div>

  {suggested.length>0&&<section className="pd-suggested" aria-label="أماكن مقترحة لك">
   <div className="yg-chapter-head"><h2>أماكن مقترحة لك</h2><span className="yg-rule"/></div>
   <SuggestedPlaces places={suggested}/>
  </section>}
 </div></main></>;
}
