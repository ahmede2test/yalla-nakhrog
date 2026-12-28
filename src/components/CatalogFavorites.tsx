'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {Heart,Trash2} from 'lucide-react';
import SuggestedPlaces,{type SuggestedPlace} from './SuggestedPlaces';
const KEY='yn_catalog_favorites_v1';
const EVENT='yn:catalog-favorites-changed';
const validId=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const max=100;
function read(){const raw=localStorage.getItem(KEY);if(!raw)return [];const parsed:unknown=JSON.parse(raw);return Array.isArray(parsed)?[...new Set(parsed.filter((id):id is string=>typeof id==='string'&&validId.test(id)))].slice(0,max):[]}
function useFavorites(){
 const [ids,setIds]=useState<string[]>([]),[error,setError]=useState(''),[ready,setReady]=useState(false),[synced,setSynced]=useState(false);
 const refresh=useCallback(()=>{try{setIds(read());setError('')}catch{setError('تعذّر الوصول للحفظ على هذا المتصفح.')}finally{setReady(true)}},[]);
 useEffect(()=>{refresh();window.addEventListener('storage',refresh);window.addEventListener(EVENT,refresh);return()=>{window.removeEventListener('storage',refresh);window.removeEventListener(EVENT,refresh)}},[refresh]);
 // Signed-in visitors get their saved places on every device: the device copy
 // is uploaded once, then the account list becomes the source of truth.
 useEffect(()=>{if(!ready||synced)return;let alive=true;(async()=>{try{
  const state=await fetch('/api/account/session',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
  if(!state?.authenticated||state.mustChange)return;
  const remote=await fetch('/api/account/favorites',{cache:'no-store'});
  if(!remote.ok||!alive)return;
  const payload=await remote.json().catch(()=>null);
  if(!Array.isArray(payload?.ids))return;
  const accountIds=(payload.ids as unknown[]).filter((id):id is string=>typeof id==='string'&&validId.test(id));
  const local=read();
  const merged=[...new Set([...local,...accountIds])].slice(0,max);
  if(merged.length!==accountIds.length)await fetch('/api/account/favorites',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:merged})}).catch(()=>null);
  localStorage.setItem(KEY,JSON.stringify(merged));
  if(alive){setSynced(true);setIds(merged);window.dispatchEvent(new Event(EVENT))}
 }catch{}})();return()=>{alive=false}},[ready,synced]);
 function toggle(id:string){try{const current=read();if(!current.includes(id)&&current.length>=max){setError(synced?'وصلت للحد الأقصى: ١٠٠ مكان محفوظ.':'وصلت للحد الأقصى: ١٠٠ مكان على هذا المتصفح.');return}const next=current.includes(id)?current.filter(x=>x!==id):[id,...current];const kept=next.slice(0,max);localStorage.setItem(KEY,JSON.stringify(kept));window.dispatchEvent(new Event(EVENT));if(synced){const on=kept.includes(id);void fetch('/api/account/favorites',{method:on?'POST':'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify(on?{ids:[id]}:{id})}).catch(()=>null)}}catch{setError('تعذّر الحفظ على هذا المتصفح. تأكد أن التخزين مسموح.')}}
 return {ids,error,ready,toggle,synced};
}
export function FavoriteButton({id}:{id:string}){const {ids,error,ready,toggle}=useFavorites();const saved=ids.includes(id);return <div className="catalog-save"><button type="button" disabled={!ready} aria-pressed={saved} onClick={()=>toggle(id)}><Heart size={17} fill={saved?'currentColor':'none'}/>{saved?'إزالة من المحفوظات':'احفظ المكان'}</button>{error&&<p role="alert">{error}</p>}</div>}
type Place={id:string;name:string;category:'restaurant'|'cafe'|'entertainment';address:string;description?:string;phone?:string;imageCount?:number;image_count?:number;openingHours?:SuggestedPlace['openingHours'];opening_hours?:SuggestedPlace['openingHours']};
type Result={id:string;place:Place|null;unavailable:boolean};
function toSuggestedPlace(place:Place):SuggestedPlace{
 return {id:place.id,name:place.name,category:place.category,address:place.address||'',description:place.description||'',phone:typeof place.phone==='string'&&place.phone.trim()?place.phone:undefined,imageCount:Math.min(4,Math.max(0,Math.floor(place.imageCount??place.image_count??0))),openingHours:(place.openingHours??place.opening_hours??null)};
}
export function SavedPlaces(){const {ids,error,ready,toggle,synced}=useFavorites();const [results,setResults]=useState<Result[]>([]),[loading,setLoading]=useState(false);
 useEffect(()=>{if(!ready)return;if(!ids.length){setResults([]);setLoading(false);return}const ac=new AbortController();setLoading(true);
  // Recheck each saved ID but cap simultaneous requests to the provider.
  (async()=>{const items:Result[]=new Array(ids.length);let next=0;async function worker(){while(next<ids.length&&!ac.signal.aborted){const index=next++,id=ids[index];try{const res=await fetch(`/api/catalog/${encodeURIComponent(id)}`,{signal:ac.signal,cache:'no-store'});if(res.status===404){items[index]={id,place:null,unavailable:false};continue}if(!res.ok)throw Error('unavailable');const data=await res.json();items[index]={id,place:data.place as Place,unavailable:false}}catch{items[index]={id,place:null,unavailable:true}}}}await Promise.all(Array.from({length:Math.min(5,ids.length)},()=>worker()));if(!ac.signal.aborted){setResults(items);setLoading(false)}})();return()=>ac.abort()},[ids,ready]);
 const savedPlaces:SuggestedPlace[]=[];const unavailableItems:Result[]=[];
 for(const r of results){if(r.place)savedPlaces.push(toSuggestedPlace(r.place));else unavailableItems.push(r)}
 return <>{ready&&ids.length>0&&<p className="saved-count">{synced?<>عندك {ids.length.toLocaleString('ar-EG')} مكان محفوظ في حسابك — بيتزامن مع كل أجهزتك</>:<>عندك {ids.length.toLocaleString('ar-EG')} من الأماكن المحفوظة على هذا المتصفح — سجّل الدخول عشان تتزامن مع أجهزتك</>}</p>}{error&&<p role="alert">{error}</p>}{!ready||loading?<><p role="status" className="yn-sr-only">بنحمّل المحفوظات…</p><div className="saved-skel-list" aria-busy="true"><div className="yn-skel yn-skel-card"/><div className="yn-skel yn-skel-card"/><div className="yn-skel yn-skel-card"/></div></>:!ids.length?<div className="catalog-empty favorites-empty"><span className="favorites-empty-icon" aria-hidden="true"><Heart size={30}/></span><h2>لسه ما حفظتش أماكن</h2><p>لما تلاقي مكان يعجبك في الدليل، دوس «احفظ المكان» وهتلاقيه هنا على طول.</p><Link href="/catalog">افتح دليل الأماكن</Link></div>:<>
   <SuggestedPlaces places={savedPlaces} layout="grid" onRemove={(id)=>toggle(id)}/>
   {unavailableItems.length>0&&<div className="saved-unavail-list"><h2>أماكن محفوظة غير متاحة حاليًا</h2>{unavailableItems.map(({id,unavailable})=><div key={id} className="saved-unavail-row"><span>{unavailable?'تعذّر تحميل أحد الأماكن المحفوظة — حدّث الصفحة لاحقًا.':'أحد الأماكن المحفوظة لم يعد متاحًا في الدليل.'}</span><button type="button" className="sug-remove" onClick={()=>toggle(id)} aria-label="إزالة المكان من المحفوظات"><Trash2 size={16}/></button></div>)}</div>}
  </>}</>
}
