'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {Heart,MapPin} from 'lucide-react';
const KEY='yn_catalog_favorites_v1';
const EVENT='yn:catalog-favorites-changed';
const validId=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const max=100;
function read(){const raw=localStorage.getItem(KEY);if(!raw)return [];const parsed:unknown=JSON.parse(raw);return Array.isArray(parsed)?[...new Set(parsed.filter((id):id is string=>typeof id==='string'&&validId.test(id)))].slice(0,max):[]}
function useFavorites(){
 const [ids,setIds]=useState<string[]>([]),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const refresh=useCallback(()=>{try{setIds(read());setError('')}catch{setError('تعذّر الوصول للحفظ على هذا المتصفح.')}finally{setReady(true)}},[]);
 useEffect(()=>{refresh();window.addEventListener('storage',refresh);window.addEventListener(EVENT,refresh);return()=>{window.removeEventListener('storage',refresh);window.removeEventListener(EVENT,refresh)}},[refresh]);
 function toggle(id:string){try{const current=read();if(!current.includes(id)&&current.length>=max){setError('وصلت للحد الأقصى: ١٠٠ مكان على هذا المتصفح.');return}localStorage.setItem(KEY,JSON.stringify(current.includes(id)?current.filter(x=>x!==id):[id,...current]));window.dispatchEvent(new Event(EVENT))}catch{setError('تعذّر الحفظ على هذا المتصفح. تأكد أن التخزين مسموح.')}}
 return {ids,error,ready,toggle};
}
export function FavoriteButton({id}:{id:string}){const {ids,error,ready,toggle}=useFavorites();const saved=ids.includes(id);return <div className="catalog-save"><button type="button" disabled={!ready} aria-pressed={saved} onClick={()=>toggle(id)}><Heart size={17} fill={saved?'currentColor':'none'}/>{saved?'إزالة من المحفوظات':'احفظ المكان'}</button>{error&&<p role="alert">{error}</p>}</div>}
type Place={id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string};
const category={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};
type Result={id:string;place:Place|null;unavailable:boolean};
export function SavedPlaces(){const {ids,error,ready,toggle}=useFavorites();const [results,setResults]=useState<Result[]>([]),[loading,setLoading]=useState(false);
 useEffect(()=>{if(!ready)return;if(!ids.length){setResults([]);setLoading(false);return}const ac=new AbortController();setLoading(true);
  // Recheck each saved ID but cap simultaneous requests to the provider.
  (async()=>{const items:Result[]=new Array(ids.length);let next=0;async function worker(){while(next<ids.length&&!ac.signal.aborted){const index=next++,id=ids[index];try{const res=await fetch(`/api/catalog/${encodeURIComponent(id)}`,{signal:ac.signal,cache:'no-store'});if(res.status===404){items[index]={id,place:null,unavailable:false};continue}if(!res.ok)throw Error('unavailable');const data=await res.json();items[index]={id,place:data.place as Place,unavailable:false}}catch{items[index]={id,place:null,unavailable:true}}}}await Promise.all(Array.from({length:Math.min(5,ids.length)},()=>worker()));if(!ac.signal.aborted){setResults(items);setLoading(false)}})();return()=>ac.abort()},[ids,ready]);
 return <><p className="saved-explainer">المحفوظات على هذا المتصفح فقط، بدون حساب. قد تختفي لو مسحت بيانات المتصفح أو استخدمت جهازًا آخر.</p>{error&&<p role="alert">{error}</p>}{!ready||loading?<><p role="status" className="yn-sr-only">بنحمّل المحفوظات…</p><div className="saved-skel-list" aria-busy="true"><div className="yn-skel yn-skel-card"/><div className="yn-skel yn-skel-card"/><div className="yn-skel yn-skel-card"/></div></>:!ids.length?<div className="catalog-empty"><h2>لسه ما حفظتش أماكن</h2><p>لما تلاقي مكان يعجبك في الدليل، احفظه وهتلاقيه هنا.</p><Link href="/catalog">افتح دليل الأماكن</Link></div>:<div className="saved-list">{results.map(({id,place,unavailable})=><article key={id}>{place?<div><span>{category[place.category]}</span><h2><Link href={`/catalog/${place.id}`}>{place.name}</Link></h2><p><MapPin size={16}/>{place.address||'العنوان غير متاح'}</p></div>:<div><h2>{unavailable?'تعذّر تحميل المكان':'المكان غير متاح حاليًا'}</h2><p>{unavailable?'جرّب تحديث الصفحة لاحقًا.':'قد يكون المكان أُخفي من الدليل.'}</p></div>}<button type="button" onClick={()=>toggle(id)} aria-label={place?`إزالة ${place.name} من المحفوظات`:'إزالة المكان من المحفوظات'}>إزالة</button></article>)}</div>}</>
}
