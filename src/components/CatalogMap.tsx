'use client';
import {useEffect,useRef,useState} from 'react';
import {Coffee,Footprints,Layers,LocateFixed,Maximize2,Minimize2,Minus,Plus,Sparkles,Utensils,X} from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import type {Map as LeafletMap,MarkerClusterGroup,TileLayer,LayerGroup} from 'leaflet';

export type MapPlace={id:string;name:string;address:string;category?:string;phone?:string|null;hours?:string|null;latitude?:number|null;longitude?:number|null;imageCount?:number};
export type MapBounds={north:number;south:number;east:number;west:number};

// Shibin El Kom (Menoufia) is the service city for this directory; the map
// opens centered on it at city zoom when no approved place has coordinates
// yet, and fits the approved located places once they exist.
const SHEBIN_EL_KOM_CENTER:import('leaflet').LatLngExpression=[30.5595,31.0095];
const CATEGORY_LABELS:Record<string,string>={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};
// Inline SVG icons (Lucide paths) drawn inside white circle markers, tinted
// per category: wine for restaurants, green for cafes, amber for fun.
const svgIcon=(paths:string)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const CATEGORY_META:Record<string,{color:string;svg:string}> = {
 restaurant:{color:'#a43d3f',svg:svgIcon('<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>')},
 cafe:{color:'#385b4d',svg:svgIcon('<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" x2="6" y1="2" y2="4"/><line x1="10" x2="10" y1="2" y2="4"/><line x1="14" x2="14" y1="2" y2="4"/>')},
 entertainment:{color:'#b3762f',svg:svgIcon('<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>')},
};
const DEFAULT_META={color:'#8b3034',svg:svgIcon('<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>')};
type LatLng=[number,number];
type RouteOption={minutes:number;meters:number;coords:LatLng[]};
type RouteState={name:string;options:{minutes:number;meters:number}[];selected:number};
type OsrmRoute={duration:number;distance:number;geometry:{coordinates:[number,number][]}};
type LeafletModule=typeof import('leaflet');

const fmtMinutes=(m:number)=>`${m.toLocaleString('ar-EG')} ${m===1?'دقيقة':m===2?'دقيقتان':'دقائق'}`;
const fmtMeters=(m:number)=>m<1000?`${m.toLocaleString('ar-EG')} م`:`${m.toLocaleString('ar-EG',{maximumFractionDigits:1,minimumFractionDigits:1})} كم`;
function haversine(a:LatLng,b:LatLng){
 const R=6371000,rad=Math.PI/180;
 const dLat=(b[0]-a[0])*rad,dLng=(b[1]-a[1])*rad;
 const h=Math.sin(dLat/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin(dLng/2)**2;
 return 2*R*Math.asin(Math.sqrt(h));
}

// Real catalog map: Leaflet over MapTiler's warm "streets" style (beige
// paper with yellow arterial roads, the Mapbox look of the reference site)
// when a public browser key is configured,
// otherwise OpenStreetMap tiles with attribution. A satellite (hybrid) base
// layer toggles from the Layers pill. Places with a published photo get a
// circular photo marker (the place's own first photo); photo-less places get
// a white circle marker with their category icon. Nearby markers cluster
// into count bubbles. Category chips filter markers locally. From any
// popup, "احسب الطريق من موقعي" geolocates the visitor and draws the walking
// route (OSRM foot profile, blue line + alternative, minutes + distance
// card) with a straight-line fallback. Markers exist only for
// admin-approved places with coordinates.
export default function CatalogMap({places,highlightedId=null,onBoundsChange,onSelectPlace}:{places:MapPlace[];highlightedId?:string|null;onBoundsChange?:(b:MapBounds)=>void;onSelectPlace?:(id:string)=>void}){
 const container=useRef<HTMLDivElement>(null);
 const wrapperRef=useRef<HTMLDivElement>(null);
 const mapRef=useRef<LeafletMap|null>(null);
 const clusterRef=useRef<MarkerClusterGroup|null>(null);
 const leafletRef=useRef<LeafletModule|null>(null);
 const tilesRef=useRef<{bright?:TileLayer;hybrid?:TileLayer}>({});
 const routeGroupRef=useRef<LayerGroup|null>(null);
 const routeDataRef=useRef<{options:RouteOption[];from:LatLng;to:LatLng}|null>(null);
 const boundsCbRef=useRef(onBoundsChange);boundsCbRef.current=onBoundsChange;
 const selectCbRef=useRef(onSelectPlace);selectCbRef.current=onSelectPlace;
 const fittedRef=useRef(false);
 const [message,setMessage]=useState('');
 const [loading,setLoading]=useState(true);
 const [ready,setReady]=useState(false);
 const [toolMessage,setToolMessage]=useState('');
 const [isFullscreen,setIsFullscreen]=useState(false);
 const [hasSat,setHasSat]=useState(false);
 const [baseMode,setBaseMode]=useState<'map'|'sat'>('map');
 const [catFilter,setCatFilter]=useState('all');
 const [route,setRoute]=useState<RouteState|null>(null);
 const located=places.filter(p=>typeof p.latitude==='number'&&typeof p.longitude==='number');

 useEffect(()=>{
  const onFullscreenChange=()=>{
   setIsFullscreen(document.fullscreenElement===wrapperRef.current);
   requestAnimationFrame(()=>mapRef.current?.invalidateSize());
  };
  document.addEventListener('fullscreenchange',onFullscreenChange);
  return ()=>document.removeEventListener('fullscreenchange',onFullscreenChange);
 },[]);

 const locateUser=()=>{
  setToolMessage('');
  if(typeof navigator==='undefined'||!navigator.geolocation){setToolMessage('تحديد الموقع غير متاح على هذا المتصفح.');return}
  navigator.geolocation.getCurrentPosition(position=>{
   const {latitude,longitude}=position.coords;
   if(latitude<30.15||latitude>30.95||longitude<30.55||longitude>31.55){setToolMessage('موقعك الحالي خارج نطاق خريطة شبين الكوم.');return}
   mapRef.current?.setView([latitude,longitude],14);
   setToolMessage('تم الانتقال إلى موقعك التقريبي.');
  },()=>setToolMessage('محتاجين إذن الموقع عشان نحدد مكانك. من إعدادات المتصفح: اسمح بالوصول للموقع، أو اضغط على الخريطة واختار مكانك.'),{enableHighAccuracy:true,timeout:8000,maximumAge:60000});
 };

 const toggleFullscreen=async()=>{
  const el=wrapperRef.current;
  if(!el)return;
  try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else if(el.requestFullscreen)await el.requestFullscreen();
   else setToolMessage('ملء الشاشة غير متاح على هذا المتصفح.');
  }catch{setToolMessage('ملء الشاشة غير متاح على هذا المتصفح.')}
 };

 function clearRoute(){
  const map=mapRef.current;
  if(map&&routeGroupRef.current){map.removeLayer(routeGroupRef.current);routeGroupRef.current=null}
  routeDataRef.current=null;
  setRoute(null);
 }

 function paintRoute(selected:number){
  const L=leafletRef.current,map=mapRef.current,data=routeDataRef.current;
  if(!L||!map||!data)return;
  if(routeGroupRef.current){map.removeLayer(routeGroupRef.current);routeGroupRef.current=null}
  const group=L.layerGroup();routeGroupRef.current=group;group.addTo(map);
  data.options.forEach((o,i)=>{
   if(i!==selected)L.polyline(o.coords,{color:'#a7b0b8',weight:5,opacity:.85,lineCap:'round',lineJoin:'round'}).addTo(group);
  });
  const main=data.options[selected];
  if(main){
   L.polyline(main.coords,{color:'#ffffff',weight:9,opacity:.9,lineCap:'round',lineJoin:'round'}).addTo(group);
   L.polyline(main.coords,{color:'#1b6fe0',weight:5.5,lineCap:'round',lineJoin:'round'}).addTo(group);
  }
  const startIcon=L.divIcon({className:'yn-route-start-wrap',html:'<span class="yn-route-start"></span>',iconSize:[20,20],iconAnchor:[10,10]});
  L.marker(data.from,{icon:startIcon,interactive:false}).addTo(group);
  const destIcon=L.divIcon({className:'yn-route-dest-wrap',html:'<span class="yn-route-dest"><span></span></span>',iconSize:[26,28],iconAnchor:[13,26]});
  L.marker(data.to,{icon:destIcon,interactive:false}).addTo(group);
 }

 function selectRoute(i:number){
  setRoute(r=>r?{...r,selected:i}:r);
  paintRoute(i);
 }

 function drawRoute(options:RouteOption[],name:string,from:LatLng,to:LatLng){
  const L=leafletRef.current,map=mapRef.current;
  if(!L||!map||!options.length)return;
  routeDataRef.current={options,from,to};
  paintRoute(0);
  setRoute({name,options:options.map(o=>({minutes:o.minutes,meters:o.meters})),selected:0});
  setToolMessage('');
  const bounds=L.latLngBounds(options[0].coords as import('leaflet').LatLngExpression[]);
  map.fitBounds(bounds,{paddingTopLeft:[28,84],paddingBottomRight:[28,28]});
 }

 function requestRoute(p:MapPlace){
  const L=leafletRef.current,map=mapRef.current;
  if(!L||!map||typeof p.latitude!=='number'||typeof p.longitude!=='number')return;
  if(typeof navigator==='undefined'||!navigator.geolocation){setToolMessage('تحديد الموقع غير متاح على هذا المتصفح لحساب الطريق.');return}
  setToolMessage('بنحسب الطريق من موقعك…');
  navigator.geolocation.getCurrentPosition(async position=>{
   const from:LatLng=[position.coords.latitude,position.coords.longitude];
   const to:LatLng=[p.latitude!,p.longitude!];
   let options:RouteOption[]=[];
   try{
    const res=await fetch(`https://router.project-osrm.org/route/v1/foot/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson&alternatives=true`);
    if(res.ok){
     const data=await res.json() as {routes?:OsrmRoute[]};
     options=(data.routes??[]).filter(r=>r.geometry?.coordinates?.length>1).map(r=>({
      minutes:Math.max(1,Math.round(r.duration/60)),
      meters:Math.round(r.distance),
      coords:r.geometry.coordinates.map(c=>[c[1],c[0]] as LatLng),
     }));
    }
   }catch{/* straight-line fallback below */}
   if(!options.length){
    const meters=Math.round(haversine(from,to));
    options=[{minutes:Math.max(1,Math.round(meters/83)),meters,coords:[from,to]}];
    drawRoute(options,p.name,from,to);
    setToolMessage('تعذّر جلب مسار الشوارع الآن، فعرضنا خطًا مستقيمًا تقريبيًا من موقعك للمكان.');
    return;
   }
   drawRoute(options,p.name,from,to);
  },()=>setToolMessage('لم نتمكن من الحصول على موقعك لحساب الطريق. جرّب تفعيل إذن الموقع من المتصفح.'),{enableHighAccuracy:true,timeout:9000,maximumAge:60000});
 }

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
   const map=L.map(container.current,{zoomControl:false,attributionControl:false,scrollWheelZoom:false,minZoom:12,maxZoom:17,maxBounds:[[30.15,30.55],[30.95,31.55]],maxBoundsViscosity:0.7}).setView(center,firstLocated?15:12);
   mapRef.current=map;
   L.control.attribution({prefix:false,position:'bottomright'}).addTo(map);
   const retinaTiles=typeof window!=='undefined'&&window.devicePixelRatio>1;
   const shared={maxZoom:20,className:'yn-map-tiles',attribution:'&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'};
   const tiles=key
    ?L.tileLayer(`https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}${retinaTiles?'@2x':''}.png?key=${encodeURIComponent(key)}`,shared)
    :L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,className:'yn-map-tiles',attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'});
   tilesRef.current.bright=tiles;
   tiles.on('tileload',()=>{if(!disposed)setLoading(false)});tiles.on('load',()=>{if(!disposed)setLoading(false)});
   tiles.on('tileerror',()=>{if(!disposed){setLoading(false);setMessage('تعذّر تحميل خلفية الخريطة. تقدر تتصفح الأماكن من القائمة.')}});
   tiles.addTo(map);
   if(key){
    const hybrid=L.tileLayer(`https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}${retinaTiles?'@2x':''}.png?key=${encodeURIComponent(key)}`,shared);
    tilesRef.current.hybrid=hybrid;
    if(!disposed)setHasSat(true);
   }
   safety=setTimeout(()=>{if(!disposed)setLoading(false)},2500);
   const report=()=>{const b=map.getBounds();boundsCbRef.current?.({north:b.getNorth(),south:b.getSouth(),east:b.getEast(),west:b.getWest()})};
   map.on('moveend',report);report();
   onResize=()=>map.invalidateSize();
   window.addEventListener('resize',onResize);
   requestAnimationFrame(()=>map.invalidateSize());
   if(!disposed)setReady(true);
  }
  setup().catch(()=>{if(!disposed){setLoading(false);setMessage('تعذّر تجهيز الخريطة. تقدر تتصفح الأماكن من القائمة.')}});
  return ()=>{disposed=true;if(onResize)window.removeEventListener('resize',onResize);if(safety)clearTimeout(safety);mapRef.current?.remove();mapRef.current=null;clusterRef.current=null;leafletRef.current=null;tilesRef.current={};routeGroupRef.current=null;routeDataRef.current=null};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);

 useEffect(()=>{
  if(!ready)return;
  const map=mapRef.current;if(!map)return;
  const bright=tilesRef.current.bright,hybrid=tilesRef.current.hybrid;
  if(baseMode==='sat'&&hybrid){if(bright&&map.hasLayer(bright))map.removeLayer(bright);if(!map.hasLayer(hybrid))hybrid.addTo(map)}
  else if(bright){if(hybrid&&map.hasLayer(hybrid))map.removeLayer(hybrid);if(!map.hasLayer(bright))bright.addTo(map)}
 },[baseMode,ready]);

 useEffect(()=>{
  const L=leafletRef.current;const map=mapRef.current;
  if(!ready||!L||!map)return;
  if(clusterRef.current){map.removeLayer(clusterRef.current);clusterRef.current=null}
  const group=L.markerClusterGroup({maxClusterRadius:56,showCoverageOnHover:false,spiderfyOnMaxZoom:true,disableClusteringAtZoom:16,iconCreateFunction:(cluster)=>L.divIcon({className:'yn-cluster-wrap',html:`<span class="yn-cluster">${cluster.getChildCount()}</span>`,iconSize:[48,48]})});
  clusterRef.current=group;map.addLayer(group);
  const visible=catFilter==='all'?located:located.filter(p=>p.category===catFilter);
  const bounds:import('leaflet').LatLngExpression[]=[];
  for(const p of visible){
   const hasPhoto=(p.imageCount??0)>0;
   const active=p.id===highlightedId;
   const meta=CATEGORY_META[p.category??'']??DEFAULT_META;
   const icon=hasPhoto
    ?L.divIcon({className:'yn-photo-marker-wrap',html:`<span class="yn-photo-marker${active?' is-active':''}"><span class="yn-photo-fallback" style="--yn-cat:${meta.color}">${meta.svg}</span><img src="/api/places/${p.id}/image?n=0&v=2&w=120" alt="" loading="lazy" onerror="this.remove()"/><span class="yn-photo-marker-tail"></span></span>`,iconSize:[52,62],iconAnchor:[26,58]})
    :L.divIcon({className:'yn-cat-marker-wrap',html:`<span class="yn-cat-marker${active?' is-active':''}" style="--yn-cat:${meta.color}">${meta.svg}</span>`,iconSize:[40,46],iconAnchor:[20,42]});
   const popup=document.createElement('div');popup.className='yn-popup';
   if(hasPhoto){const im=document.createElement('img');im.src=`/api/places/${p.id}/image?n=0&v=2&w=320`;im.alt='';im.className='yn-popup-img';im.loading='lazy';popup.append(im)}
   const title=document.createElement('strong');title.textContent=p.name;popup.append(title);
   const catLabel=p.category?CATEGORY_LABELS[p.category]:'';
   if(catLabel){popup.append(document.createElement('br'));const c=document.createElement('span');c.className='yn-popup-cat';c.textContent=catLabel;popup.append(c)}
   if(p.address){popup.append(document.createElement('br'));const a=document.createElement('span');a.textContent=p.address;popup.append(a)}
   if(p.hours){popup.append(document.createElement('br'));const h=document.createElement('span');h.textContent='المواعيد: '+p.hours;popup.append(h)}
   if(p.phone){popup.append(document.createElement('br'));const ph=document.createElement('span');ph.textContent='الهاتف: '+p.phone;popup.append(ph)}
   popup.append(document.createElement('br'));
   const link=document.createElement('a');link.href=`/catalog/${p.id}`;link.textContent='تفاصيل المكان';popup.append(link);
   const actions=document.createElement('div');actions.className='yn-popup-actions';
   const routeBtn=document.createElement('button');routeBtn.type='button';routeBtn.className='yn-popup-route';routeBtn.textContent='احسب الطريق من موقعي';
   routeBtn.addEventListener('click',()=>{routeBtn.textContent='بنحسب الطريق…';requestRoute(p)});
   const gmaps=document.createElement('a');gmaps.className='yn-popup-gmaps';gmaps.href=`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`;gmaps.target='_blank';gmaps.rel='noopener noreferrer';gmaps.textContent='الاتجاهات في خرائط جوجل';
   actions.append(routeBtn,gmaps);popup.append(actions);
   const marker=L.marker([p.latitude!,p.longitude!],{icon,keyboard:false}).bindPopup(popup,{closeButton:true,maxWidth:260});
   marker.on('click',()=>selectCbRef.current?.(p.id));
   group.addLayer(marker);
   bounds.push([p.latitude!,p.longitude!]);
  }
  if(!fittedRef.current&&bounds.length>1){
   const lats=bounds.map(b=>(b as [number,number])[0]),lngs=bounds.map(b=>(b as [number,number])[1]);
   const span=(Math.max(...lats)-Math.min(...lats))+(Math.max(...lngs)-Math.min(...lngs));
   if(Number.isFinite(span)&&span<5){map.fitBounds(bounds as import('leaflet').LatLngBoundsExpression,{paddingTopLeft:[36,84],paddingBottomRight:[36,36]});fittedRef.current=true}
  }else if(!fittedRef.current&&bounds.length===1){
   map.setView(bounds[0],15);fittedRef.current=true;
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ready,places,highlightedId,catFilter]);

 return <div ref={wrapperRef} className="yn-map-frame" style={{position:'relative'}}>
  
  <div ref={container} className="explore-map" style={{height:420,width:'100%'}} role="application" aria-label="خريطة الأماكن المنشورة في شبين الكوم"/>
  {located.length>0&&<div className="yn-map-chips" role="group" aria-label="تصفية علامات الخريطة حسب النوع">
   <button type="button" className={catFilter==='all'?'is-active':''} aria-pressed={catFilter==='all'} onClick={()=>setCatFilter('all')}>الكل</button>
   <button type="button" className={catFilter==='restaurant'?'is-active':''} aria-pressed={catFilter==='restaurant'} onClick={()=>setCatFilter('restaurant')}><Utensils size={15}/>مطاعم</button>
   <button type="button" className={catFilter==='cafe'?'is-active':''} aria-pressed={catFilter==='cafe'} onClick={()=>setCatFilter('cafe')}><Coffee size={15}/>كافيهات</button>
   <button type="button" className={catFilter==='entertainment'?'is-active':''} aria-pressed={catFilter==='entertainment'} onClick={()=>setCatFilter('entertainment')}><Sparkles size={15}/>ترفيه</button>
  </div>}
  
  {route&&<div className="yn-route-card" role="status">
   <span className="yn-route-walk" aria-hidden="true"><Footprints size={19}/></span>
   <span className="yn-route-opts">
    {route.options.map((o,i)=><button key={i} type="button" className={'yn-route-opt'+(i===route.selected?' is-selected':'')} aria-pressed={i===route.selected} onClick={()=>selectRoute(i)}>{i===0?'الأسرع':'بديل'} · {fmtMinutes(o.minutes)} · {fmtMeters(o.meters)}</button>)}
   </span>
   <span className="yn-route-to">إلى {route.name}</span>
   <button type="button" className="yn-route-close" aria-label="إغلاق الطريق" onClick={clearRoute}><X size={16}/></button>
  </div>}
  <div className="yn-map-tools">
   <button type="button" className="yn-map-tool-button" aria-label="تكبير الخريطة" title="تكبير" onClick={()=>mapRef.current?.zoomIn()}><Plus size={19}/></button>
   <button type="button" className="yn-map-tool-button" aria-label="تصغير الخريطة" title="تصغير" onClick={()=>mapRef.current?.zoomOut()}><Minus size={19}/></button>
   <button type="button" className="yn-map-tool-button" aria-label="تحديد موقعي" title="تحديد موقعي" onClick={locateUser}><LocateFixed size={19}/></button>
   <button type="button" className="yn-map-tool-button" aria-label={isFullscreen?'الخروج من ملء الشاشة':'ملء الشاشة'} title={isFullscreen?'الخروج من ملء الشاشة':'ملء الشاشة'} onClick={()=>void toggleFullscreen()}>{isFullscreen?<Minimize2 size={19}/>:<Maximize2 size={19}/>}</button>
  </div>
  {hasSat&&<button type="button" className="yn-map-layers" aria-pressed={baseMode==='sat'} aria-label={baseMode==='sat'?'عرض الخريطة العادية':'عرض صور الأقمار الصناعية'} onClick={()=>setBaseMode(m=>m==='sat'?'map':'sat')}><Layers size={16}/><span>{baseMode==='sat'?'الخريطة':'أقمار صناعية'}</span></button>}
  {toolMessage&&<p className="yn-map-tool-message" role="status">{toolMessage}</p>}
  {loading&&<><div className="yn-map-loading" aria-hidden="true"><span/></div><p role="status" className="yn-sr-only">بنحمّل الخريطة…</p></>}
  {message?<p role="status">{message}</p>:located.length===0?<p role="status" className="yn-sr-only">الخريطة جاهزة، ولا توجد بعد أماكن منشورة بموقع محدد.</p>:<p role="status" className="yn-sr-only">علامات الخريطة لأماكن منشورة حدّد أصحابها موقعها ووافقت عليها المراجعة.</p>}
 </div>;
}
