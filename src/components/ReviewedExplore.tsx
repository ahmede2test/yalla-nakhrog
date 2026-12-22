'use client';
import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {MapPin,Search} from 'lucide-react';
import SiteHeader from './SiteHeader';
import type {PublicPlace} from '@/lib/server/catalog-adapter';
import {filterPublicPlaces} from '@/lib/public-place-filter';
const categories=['الكل','مطاعم وكافيهات','مطاعم','كافيهات','ترفيه'];
const labels:Record<PublicPlace['category'],string>={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};
export default function ReviewedExplore({places}:{places:PublicPlace[]}){
 const [query,setQuery]=useState(''),[category,setCategory]=useState('الكل');
 useEffect(()=>{const params=new URLSearchParams(window.location.search);setQuery(params.get('q')||'');const value=params.get('category');if(value&&categories.includes(value))setCategory(value)},[]);
 const results=useMemo(()=>filterPublicPlaces(places,query,category),[places,query,category]);
 return <main className="explore-page" dir="rtl"><SiteHeader realCatalog/><div className="explore-content">
  <div className="explore-intro"><div><div className="kicker"><span/> خروجات على مزاجك</div><h1>اكتشف <em>شبين الكوم</em></h1><p>أماكن أُرسلت للمراجعة وتمت الموافقة على نشرها.</p></div></div>
  <label className="reviewed-search">بتدور على إيه؟ <input aria-label="ابحث عن مكان" value={query} onChange={e=>setQuery(e.target.value)} placeholder="اسم المكان أو عنوانه"/></label>
  <div className="explore-tabs" role="group" aria-label="الأقسام">{categories.map(c=><button key={c} aria-pressed={category===c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
  <div className="explore-layout reviewed-layout">
   <section className="results-panel"><div className="results-heading"><div><h2>الأماكن المنشورة</h2><p>عرض {results.length} من {places.length}</p></div></div><div className="results-list">{results.map(place=><article className="explore-card reviewed-card" key={place.id}><div className="explore-card-body"><div className="explore-card-meta"><span>{labels[place.category]}</span></div><h3><Link href={`/owner-place/${place.id}`}>{place.name}</Link></h3>{place.description&&<p>{place.description}</p>}{place.address&&<div className="card-location"><MapPin size={15}/>{place.address}</div>}<Link className="explore-quick" href={`/owner-place/${place.id}`}>تفاصيل المكان ←</Link></div></article>)}</div>{results.length===0&&<div className="explore-empty"><Search size={30}/><h3>{places.length?'مفيش أماكن مطابقة':'لا توجد أماكن منشورة حاليًا'}</h3><p>{places.length?'جرّب كلمة أو قسم تاني.':'الأماكن بتظهر بعد مراجعتها والموافقة على نشرها.'}</p></div>}</section>
  </div></div></main>;
}
