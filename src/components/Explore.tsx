'use client';
import SiteHeader from './SiteHeader';
import {useFavorites} from './useFavorites';
import { imageSrcSet } from '@/lib/images';
import { useScrollableTabs } from './useScrollableTabs';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLayer } from './useLayer';
import dynamic from 'next/dynamic';
import { ArrowRight, Coffee, Gamepad2, Heart, Map as MapIcon, MapPin, Search, SlidersHorizontal, UtensilsCrossed, X } from 'lucide-react';
import Link from 'next/link';

import { demoData, type DemoPlace } from '@/lib/demo';
const places=demoData.list();
import { categoryIcon } from '@/lib/categories';
import { mapAvailable } from '@/lib/map';
const cats=['الكل','مطاعم وكافيهات','مطاعم','كافيهات','ترفيه','عروض'];
const normalize=(value:string)=>value.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').trim();
const MapView=dynamic(()=>import('./ExploreMap'),{ssr:false,loading:()=> <div className="map-loading">جاري تجهيز الخريطة…</div>});
type Bounds = {north:number;south:number;east:number;west:number};
export default function Explore() {
 const [query,setQuery]=useState(''); const [category,setCategory]=useState('الكل'); const [subtype,setSubtype]=useState('الكل');
 const [address,setAddress]=useState(''); const [area,setArea]=useState('الكل'); const [sort,setSort]=useState('default');
 const exploreTabs=useScrollableTabs(category);
 const [mapSearch,setMapSearch]=useState(false); const [bounds,setBounds]=useState<Bounds|null>(null);
 const [filterTab,setFilterTab]=useState<'فلترة'|'الأقسام'>('فلترة');
 const [mobileMap,setMobileMap]=useState(false); const [filtersOpen,setFiltersOpen]=useState(false);
 const filterRef=useRef<HTMLElement>(null);const closeFilters=useCallback(()=>setFiltersOpen(false),[]);useLayer(filtersOpen,filterRef,closeFilters);
 const {ids:favorite,toggle:toggleFavorite}=useFavorites(); const [quick,setQuick]=useState<DemoPlace|null>(null);
 useEffect(()=>{ const params=new URLSearchParams(window.location.search);setQuery(params.get('q')||''); const cat=params.get('category');if(cat&&cats.includes(cat))setCategory(cat); },[]);
 const results=useMemo(()=>places.filter(p=>{
   const categoryMatch=category==='الكل'||category==='عروض'&&p.id%2===1||p.category===category||(category==='مطاعم وكافيهات'&&(p.category==='مطاعم'||p.category==='كافيهات'));
   const mapMatch=!mapSearch||!bounds||(p.lat<=bounds.north&&p.lat>=bounds.south&&p.lng<=bounds.east&&p.lng>=bounds.west);
   return categoryMatch && (subtype==='الكل'||p.subtype===subtype) && (area==='الكل'||p.area===area) && normalize(`${p.name} ${p.english} ${p.category} ${p.subtype} ${p.description}`).includes(normalize(query)) && normalize(p.address).includes(normalize(address)) && mapMatch;
 }).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,'ar'):sort==='rating'?b.rating-a.rating:a.id-b.id),[query,category,subtype,area,address,sort,mapSearch,bounds]);
 const reset=()=>{setQuery('');setCategory('الكل');setSubtype('الكل');setArea('الكل');setAddress('');setSort('default');setMapSearch(false)};
 return <main className="explore-page" dir="rtl">
  <SiteHeader/>
  <div className="explore-content"><div className="explore-intro"><div><div className="kicker"><span/> خروجات على مزاجك</div><h1>اكتشف <em>شبين الكوم</em></h1><p>دور على خروجة تناسبك، وسيب الباقي علينا.</p></div><span className="explore-demo"><span/> بيانات تجريبية</span></div>
  <div className="explore-banner">الأماكن والعناوين والدبابيس أمثلة خيالية للتجربة فقط، وليست مواقع حقيقية أو موثقة.</div>
  <div className={'scrollable-tabs '+(exploreTabs.hint?'has-overflow hint-'+exploreTabs.hint:'')}><div className="explore-tabs" ref={exploreTabs.ref} role="group" aria-label="الأقسام">{cats.map(c=><button aria-pressed={category===c} className={category===c?'active':''} onClick={()=>{setCategory(c);setSubtype('الكل')}} key={c}>{c==='مطاعم'?<UtensilsCrossed size={17}/>:c==='كافيهات'?<Coffee size={17}/>:c==='ترفيه'?<Gamepad2 size={17}/>:null}{c}<small>{c==='الكل'?places.length:places.filter(p=>(c==='عروض'&&p.id%2===1)||p.category===c||(c==='مطاعم وكافيهات'&&(p.category==='مطاعم'||p.category==='كافيهات'))).length}</small></button>)}</div></div>
  <div className="explore-mobile-actions"><button onClick={()=>setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={17}/> الفلاتر</button><button onClick={()=>setMobileMap(!mobileMap)}><MapIcon size={17}/>{mobileMap?'عرض القائمة':'عرض الخريطة'}</button></div>
  <div className="explore-layout">{filtersOpen&&<div className="filter-backdrop" aria-hidden="true" onClick={closeFilters}/>}<aside ref={filterRef} aria-label="فلاتر البحث" className={'explore-filters '+(filtersOpen?'show':'')}><div className="filter-sheet-heading"><strong>فلتر خروجاتك</strong><button aria-label="إغلاق الفلاتر" onClick={closeFilters}><X size={22}/></button></div><div className="sidebar-tabs"><button className={filterTab==='فلترة'?'active':''} onClick={()=>setFilterTab('فلترة')}>فلترة</button><button className={filterTab==='الأقسام'?'active':''} onClick={()=>setFilterTab('الأقسام')}>الأقسام</button></div>{filterTab==='الأقسام'?<div className="sidebar-categories">{(['مطاعم','كافيهات','ترفيه','عروض'] as const).map(c=><button key={c} onClick={()=>{setCategory(c);setSubtype('الكل');setFiltersOpen(false)}}><b>{c}</b><span>{places.filter(p=>p.category===c).length ? `${places.filter(p=>p.category===c).length} مثال`:'لا توجد أماكن'}</span></button>)}</div>:<><div className="filter-heading"><div><SlidersHorizontal size={18}/><h2>فلتر خروجاتك</h2></div><button onClick={reset}>إعادة الفلترة</button></div><div className="filter-fields"><label>بتدور على إيه؟<div className="input-icon"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="اسم المكان أو نوعه"/></div></label><label>القسم<select value={category} onChange={e=>{setCategory(e.target.value);setSubtype('الكل')}}>{cats.map(c=><option key={c}>{c}</option>)}</select></label><label>التصنيف<select value={subtype} onChange={e=>setSubtype(e.target.value)}><option>الكل</option>{[...new Set(places.filter(p=>category==='الكل'||p.category===category||(category==='مطاعم وكافيهات'&&(p.category==='مطاعم'||p.category==='كافيهات'))).map(p=>p.subtype))].map(s=><option key={s}>{s}</option>)}</select></label><label>العنوان<input value={address} onChange={e=>setAddress(e.target.value)} placeholder="ابحث بالعنوان"/></label><label>المنطقة<select value={area} onChange={e=>setArea(e.target.value)}><option>الكل</option><option>منطقة تجريبية</option></select></label><label>الترتيب<select value={sort} onChange={e=>setSort(e.target.value)}><option value="default">الترتيب الافتراضي</option><option value="name">الاسم</option><option value="rating">الأعلى تقييمًا (تجريبي)</option></select></label></div><button className="filter-done" onClick={()=>setFiltersOpen(false)}>عرض النتائج</button></>}</aside>
  <section className={'results-panel '+(mobileMap?'mobile-hide':'')}><div className="results-heading"><div><h2>أماكن ممكن تعجبك</h2><p>عرض {results.length} من {places.length} أمثلة</p></div><span><MapPin size={15}/> شبين الكوم</span></div><div className="results-list">{results.map((p,index)=><article className="explore-card" key={p.id}><div className="explore-card-image"><img className="card-cover" src={p.image} srcSet={imageSrcSet(p.image)} sizes="(max-width:700px) 120px, 500px" width="500" height="190" alt="" loading={index===0?"eager":"lazy"} fetchPriority={index===0?"high":"auto"}/><span className="explore-example">مثال توضيحي</span><span className="card-logo"><img src={categoryIcon(p.category)} width="30" height="30" alt=""/></span><button aria-label={favorite.includes(p.id)?'إزالة من المفضلة':'إضافة للمفضلة'} onClick={()=>toggleFavorite(p.id)}><Heart size={19} fill={favorite.includes(p.id)?'currentColor':'none'}/></button></div><div className="explore-card-body"><div className="explore-card-meta"><span>{p.category} · ★ {p.rating.toFixed(1)} تقييم تجريبي</span></div><h3><Link href={`/place/${p.id}`}>{p.name}</Link></h3><small dir="ltr">{p.english}</small><p>{p.description}</p><div className="card-location"><MapPin size={15}/>{p.area} · شبين الكوم</div><button className="explore-quick" onClick={()=>setQuick(p)}>عرض سريع ←</button></div></article>)}</div>{!results.length&&<div className="explore-empty"><Search size={30}/><h3>مفيش أماكن مطابقة</h3><p>جرب تغيّر الفلاتر أو ابحث بكلمة تانية.</p><button onClick={reset}>إعادة الفلترة</button></div>}</section>
  <section className={'map-panel '+(!mobileMap?'mobile-hide':'')} aria-label="خريطة الأماكن التجريبية"><div className="map-toolbar"><div><b>استكشف على الخريطة</b><small>المواقع المعروضة للتوضيح فقط</small></div><label><input type="checkbox" disabled={!mapAvailable} checked={mapSearch} onChange={e=>setMapSearch(e.target.checked)}/> البحث أثناء تحريك الخريطة</label></div><MapView places={results} onBoundsChange={setBounds}/>{mapAvailable&&<p className="map-fallback">لو الخريطة محمّلتش، تقدر تستخدم قائمة النتائج والفلاتر.</p>}</section></div></div>
  {quick&&<div className="modal-backdrop" onClick={()=>setQuick(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="عرض سريع" onClick={e=>e.stopPropagation()}><button className="modal-close" aria-label="إغلاق" onClick={()=>setQuick(null)}><X size={20}/></button><span className="modal-spark">✳</span><h2>{quick.name}</h2><p>{quick.description} ده مثال توضيحي مش مكان حقيقي، ومفيش بيانات اتصال أو عنوان فعلي.</p><Link href={`/place/${quick.id}`} className="modal-ok">شوف تفاصيل المثال</Link></div></div>}
 </main>;
}
