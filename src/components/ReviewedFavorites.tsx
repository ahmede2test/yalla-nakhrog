'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {Heart,MapPin} from 'lucide-react';
import type {PublicPlace} from '@/lib/server/catalog-adapter';
const key='yn_reviewed_favorites_v1',event='yn:reviewed-favorites';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function read():string[]{const parsed:unknown=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(parsed)?[...new Set(parsed.filter((x):x is string=>typeof x==='string'&&uuid.test(x)))].slice(0,100):[]}
function useReviewedFavorites(){
 const [ids,setIds]=useState<string[]>([]),[ready,setReady]=useState(false),[error,setError]=useState('');
 const refresh=useCallback(()=>{try{setIds(read());setError('')}catch{setError('تعذّر الوصول للمحفوظات على هذا المتصفح.')}finally{setReady(true)}},[]);
 useEffect(()=>{refresh();window.addEventListener('storage',refresh);window.addEventListener(event,refresh);return()=>{window.removeEventListener('storage',refresh);window.removeEventListener(event,refresh)}},[refresh]);
 function toggle(id:string){try{const current=read();if(!uuid.test(id))return;if(!current.includes(id)&&current.length>=100){setError('وصلت للحد الأقصى: ١٠٠ مكان على هذا المتصفح.');return}localStorage.setItem(key,JSON.stringify(current.includes(id)?current.filter(x=>x!==id):[id,...current]));window.dispatchEvent(new Event(event))}catch{setError('تعذّر الحفظ على هذا المتصفح.')}}
 return {ids,ready,error,toggle};
}
export function ReviewedFavoriteButton({id}:{id:string}){const {ids,ready,error,toggle}=useReviewedFavorites();const saved=ids.includes(id);return <div className="catalog-save"><button type="button" disabled={!ready} aria-pressed={saved} onClick={()=>toggle(id)}><Heart size={17} fill={saved?'currentColor':'none'}/>{saved?'إزالة من المحفوظات':'احفظ المكان'}</button>{error&&<p role="alert">{error}</p>}</div>}
type Result={id:string;place:PublicPlace|null;unavailable:boolean};
export function ReviewedSavedPlaces(){const {ids,ready,error,toggle}=useReviewedFavorites();const [results,setResults]=useState<Result[]>([]),[loading,setLoading]=useState(false);
 useEffect(()=>{if(!ready)return;if(!ids.length){setResults([]);setLoading(false);return}const ac=new AbortController();setLoading(true);
 // Limit concurrent reads; each lookup rechecks visibility, even for old saved IDs.
 (async()=>{const out:Result[]=new Array(ids.length);let next=0;async function worker(){while(next<ids.length){const index=next++,id=ids[index];try{const res=await fetch(`/api/reviewed-places/${encodeURIComponent(id)}`,{signal:ac.signal,cache:'no-store'});if(res.status===404){out[index]={id,place:null,unavailable:false};continue}if(!res.ok)throw Error('unavailable');const data=await res.json();out[index]={id,place:data.place,unavailable:false}}catch{out[index]={id,place:null,unavailable:true}}}}await Promise.all(Array.from({length:Math.min(5,ids.length)},()=>worker()));if(!ac.signal.aborted){setResults(out);setLoading(false)}})();return()=>ac.abort()},[ids,ready]);
 const category={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};
 return <><p className="saved-explainer">المحفوظات على هذا المتصفح فقط، وقد تختفي عند مسح بياناته أو استخدام جهاز آخر.</p>{error&&<p role="alert">{error}</p>}{!ready||loading?<><p role="status" className="yn-sr-only">بنحمّل المحفوظات…</p><div className="saved-skel-list" aria-busy="true"><div className="yn-skel yn-skel-card"/><div className="yn-skel yn-skel-card"/><div className="yn-skel yn-skel-card"/></div></>:!ids.length?<div className="catalog-empty"><h2>لسه ما حفظتش أماكن</h2><p>احفظ مكان من صفحة تفاصيله عشان تلاقيه هنا.</p><Link href="/explore">اكتشف الأماكن</Link></div>:<div className="saved-list">{results.map(({id,place,unavailable})=><article key={id}>{place?<div><span>{category[place.category]}</span><h2><Link href={`/owner-place/${place.id}`}>{place.name}</Link></h2><p><MapPin size={16}/>{place.address||'العنوان غير متاح'}</p></div>:<div><h2>{unavailable?'تعذّر تحميل المكان':'المكان غير متاح حاليًا'}</h2><p>{unavailable?'جرّب تحديث الصفحة لاحقًا.':'قد يكون المكان أُخفي من الدليل.'}</p></div>}<button type="button" onClick={()=>toggle(id)} aria-label={place?`إزالة ${place.name} من المحفوظات`:'إزالة المكان من المحفوظات'}>إزالة</button></article>)}</div>}</>
}
