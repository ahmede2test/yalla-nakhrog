'use client';
import {useEffect,useRef,useState} from 'react';
import {MapPin} from 'lucide-react';
import type {Map as LeafletMap,MarkerClusterGroup} from 'leaflet';

export type MapPlace={id:string;name:string;address:string;category?:string;phone?:string|null;hours?:string|null;latitude?:number|null;longitude?:number|null;imageCount?:number};
export type MapBounds={north:number;south:number;east:number;west:number};

// Shibin El Kom (Menoufia) is the service city for this directory; the map
// opens centered on it at city zoom when no approved place has coordinates
// yet, and fits the approved located places once they exist.
const SHEBIN_EL_KOM_CENTER:import('leaflet').LatLngExpression=[30.5595,31.0095];
const CATEGORY_LABELS:Record<string,string>={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};
type LeafletModule=typeof import('leaflet');

// Real catalog map: Leaflet over MapTiler when a public browser key is
// configured, otherwise OpenStreetMap tiles with attribution. Places with a
// published photo get a circular photo marker (the place's own first photo);
// places without one keep the classic pin. Nearby markers cluster into count
// bubbles. Markers exist only for admin-approved places with coordinates.
export default function CatalogMap({places,highlightedId=null,onBoundsChange,onSelectPlace}:{places:MapPlace[];highlightedId?:string|null;onBoundsChange?:(b:MapBounds)=>void;onSelectPlace?:(id:string)=>void}){
 const container=useRef<HTMLDivElement>(null);
 const mapRef=useRef<LeafletMap|null>(null);
 const clusterRef=useRef<MarkerClusterGroup|null>(null);
 const leafletRef=useRef<LeafletModule|null>(null);
 const boundsCbRef=useRef(onBoundsChange);boundsCbRef.current=onBoundsChange;
 const selectCbRef=useRef(onSelectPlace);selectCbRef.current=onSelectPlace;
 const fittedRef=useRef(false);
 const [message,setMessage]=useState('');
 const [loading,setLoading]=useState(true);
 const [ready,setReady]=useState(false);
 const located=places.filter(p=>typeof p.latitude==='number'&&typeof p.longitude==='number');

 useEffect(()=>{
  let disposed=false;
  let onResize:(()=>void)|null=null;
  let safety:ReturnType<typeof setTimeout>|null=null;
  async function setup(){
   if(!container.current)return;
   const leaflet=await import('leaflet');
   const L=((leaflet as unknown as {default?:LeafletModule}).default ?? leaflet) as LeafletModule;
   (window as unknown as {L:LeafletModule}).L=L;
   await import('leaflet.markercluster');
   if(disposed||!container.current)return;
   leafletRef.current=L;
   const key=(process.env.NEXT_PUBLIC_MAPTILER_KEY||'').trim();
   const firstLocated=located[0];
   const center:import('leaflet').LatLngExpression=firstLocated?[firstLocated.latitude!,firstLocated.longitude!]:SHEBIN_EL_KOM_CENTER;
   const map=L.map(container.current,{zoomControl:true,scrollWheelZoom:false,minZoom:12,maxZoom:17,maxBounds:[[30.15,30.55],[30.95,31.55]],maxBoundsViscosity:0.7}).setView(center,firstLocated?15:13);
   mapRef.current=map;
   L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
   const tiles=key
    ?L.tileLayer(`https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}`,{maxZoom:20,attribution:'&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'})
    :L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'});
   tiles.on('load',()=>{if(!disposed)setLoading(false)});
   tiles.on('tileerror',()=>{if(!disposed){setLoading(false);setMessage('تعذّر تحميل خلفية الخريطة. تقدر تتصفح الأماكن من القائمة.')}});
   tiles.addTo(map);
   safety=setTimeout(()=>{if(!disposed)setLoading(false)},8000);
   const report=()=>{const b=map.getBounds();boundsCbRef.current?.({north:b.getNorth(),south:b.getSouth(),east:b.getEast(),west:b.getWest()})};
   map.on('moveend',report);report();
   onResize=()=>map.invalidateSize();
   window.addEventListener('resize',onResize);
   requestAnimationFrame(()=>map.invalidateSize());
   if(!disposed)setReady(true);
  }
  setup().catch(()=>{if(!disposed){setLoading(false);setMessage('تعذّر تجهيز الخريطة. تقدر تتصفح الأماكن من القائمة.')}});
  return ()=>{disposed=true;if(onResize)window.removeEventListener('resize',onResize);if(safety)clearTimeout(safety);mapRef.current?.remove();mapRef.current=null;clusterRef.current=null;leafletRef.current=null};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);

 useEffect(()=>{
  const L=leafletRef.current;const map=mapRef.current;
  if(!ready||!L||!map)return;
  if(clusterRef.current){map.removeLayer(clusterRef.current);clusterRef.current=null}
  const group=L.markerClusterGroup({maxClusterRadius:56,showCoverageOnHover:false,spiderfyOnMaxZoom:true,disableClusteringAtZoom:16,iconCreateFunction:(cluster)=>L.divIcon({className:'yn-cluster-wrap',html:`<span class="yn-cluster">${cluster.getChildCount()}</span>`,iconSize:[42,42]})});
  clusterRef.current=group;map.addLayer(group);
  const bounds:import('leaflet').LatLngExpression[]=[];
  for(const p of located){
   const hasPhoto=(p.imageCount??0)>0;
   const active=p.id===highlightedId;
   const icon=hasPhoto
    ?L.divIcon({className:'yn-photo-marker-wrap',html:`<span class="yn-photo-marker${active?' is-active':''}"><img src="/api/places/${p.id}/image?n=0" alt="" loading="lazy"/><span class="yn-photo-marker-tail"></span></span>`,iconSize:[46,54],iconAnchor:[23,50]})
    :L.divIcon({className:'yn-map-icon',html:`<span class="yn-pin${active?' is-active':''}"><span></span></span>`,iconSize:[28,28],iconAnchor:[14,26]});
   const popup=document.createElement('div');popup.className='yn-popup';
   if(hasPhoto){const im=document.createElement('img');im.src=`/api/places/${p.id}/image?n=0`;im.alt='';im.className='yn-popup-img';im.loading='lazy';popup.append(im)}
   const title=document.createElement('strong');title.textContent=p.name;popup.append(title);
   const catLabel=p.category?CATEGORY_LABELS[p.category]:'';
   if(catLabel){popup.append(document.createElement('br'));const c=document.createElement('span');c.className='yn-popup-cat';c.textContent=catLabel;popup.append(c)}
   if(p.address){popup.append(document.createElement('br'));const a=document.createElement('span');a.textContent=p.address;popup.append(a)}
   if(p.hours){popup.append(document.createElement('br'));const h=document.createElement('span');h.textContent='المواعيد: '+p.hours;popup.append(h)}
   if(p.phone){popup.append(document.createElement('br'));const ph=document.createElement('span');ph.textContent='الهاتف: '+p.phone;popup.append(ph)}
   popup.append(document.createElement('br'));
   const link=document.createElement('a');link.href=`/catalog/${p.id}`;link.textContent='تفاصيل المكان';popup.append(link);
   const marker=L.marker([p.latitude!,p.longitude!],{icon,keyboard:false}).bindPopup(popup,{closeButton:true,maxWidth:260});
   marker.on('click',()=>selectCbRef.current?.(p.id));
   group.addLayer(marker);
   bounds.push([p.latitude!,p.longitude!]);
  }
  if(!fittedRef.current&&bounds.length>1){
   const lats=bounds.map(b=>(b as [number,number])[0]),lngs=bounds.map(b=>(b as [number,number])[1]);
   const span=(Math.max(...lats)-Math.min(...lats))+(Math.max(...lngs)-Math.min(...lngs));
   if(Number.isFinite(span)&&span<5){map.fitBounds(bounds as import('leaflet').LatLngBoundsExpression,{padding:[36,36]});fittedRef.current=true}
  }else if(!fittedRef.current&&bounds.length===1){
   map.setView(bounds[0],15);fittedRef.current=true;
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ready,places,highlightedId]);

 return <div style={{position:'relative'}}>
  <div ref={container} className="explore-map" style={{height:420,width:'100%'}} role="application" aria-label="خريطة الأماكن المنشورة في شبين الكوم"/>
  <span style={{position:'absolute',top:10,insetInlineStart:10,zIndex:500,background:'rgba(255,255,255,.92)',border:'1px solid rgba(0,0,0,.08)',borderRadius:999,padding:'4px 12px',fontSize:12,fontWeight:700,color:'#9e2b25',boxShadow:'0 1px 4px rgba(0,0,0,.18)',pointerEvents:'none'}}>شبين الكوم • المنوفية</span>
  {loading&&<div style={{position:'absolute',top:0,insetInline:0,height:420,zIndex:600,display:'flex',alignItems:'center',justifyContent:'center',background:'rgba(248,247,243,.45)',pointerEvents:'none'}}><span style={{background:'rgba(255,255,255,.92)',border:'1px solid rgba(0,0,0,.08)',borderRadius:999,padding:'6px 16px',fontSize:13,fontWeight:700,color:'#9e2b25'}}>بنحمّل الخريطة…</span></div>}
  {message?<p role="status">{message}</p>:located.length===0?<p role="status"><MapPin size={15}/> الخريطة جاهزة، وعلامات الأماكن هتظهر هنا لما أصحاب الأماكن يحددوا موقع أماكنهم وتتوافق عليها المراجعة.</p>:<p role="status">كل علامة على الخريطة لمكان منشور حدّد صاحبه موقعه ووافقت عليه المراجعة، والعلامة الدائرية فيها صورة المكان نفسه.</p>}
 </div>;
}
