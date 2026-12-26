'use client';
import {useEffect,useRef,useState} from 'react';
import {MapPin} from 'lucide-react';

export type MapPlace={id:string;name:string;address:string;category?:string;phone?:string|null;hours?:string|null;latitude?:number|null;longitude?:number|null};

// Shibin El Kom (Menoufia) is the service city for this directory; the map
// opens centered on it at city zoom when no approved place has coordinates
// yet, and fits the approved located places once they exist.
const SHEBIN_EL_KOM_CENTER:import('leaflet').LatLngExpression=[30.5595,31.0095];
const CATEGORY_LABELS:Record<string,string>={restaurant:'مطعم',cafe:'كافيه',entertainment:'ترفيه'};

// Real catalog map: Leaflet over MapTiler when a public browser key is
// configured, otherwise OpenStreetMap tiles with attribution. Markers come
// only from places whose owner supplied coordinates and an admin approved
// them; places without coordinates stay in the list without a marker.
export default function CatalogMap({places}:{places:MapPlace[]}){
 const container=useRef<HTMLDivElement>(null);
 const [message,setMessage]=useState('');
 const located=places.filter(p=>typeof p.latitude==='number'&&typeof p.longitude==='number');
 useEffect(()=>{
  let disposed=false;
  let map:import('leaflet').Map|null=null;
  async function setup(){
   if(!container.current)return;
   const leaflet=await import('leaflet');
   const L=(leaflet as unknown as {default?:typeof import('leaflet')}).default ?? leaflet;
   if(disposed||!container.current)return;
   const key=(process.env.NEXT_PUBLIC_MAPTILER_KEY||'').trim();
   const center:import('leaflet').LatLngExpression=located.length?[located[0].latitude!,located[0].longitude!]:SHEBIN_EL_KOM_CENTER;
   map=L.map(container.current,{zoomControl:true}).setView(center,located.length?15:13);
   L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
   const tiles=key
    ?L.tileLayer(`https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}`,{maxZoom:20,attribution:'&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'})
    :L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'});
   tiles.on('tileerror',()=>{if(!disposed)setMessage('تعذّر تحميل خلفية الخريطة. تقدر تتصفح الأماكن من القائمة.')});
   tiles.addTo(map);
   const bounds:import('leaflet').LatLngExpression[]=[];
   for(const p of located){
    const icon=L.divIcon({className:'yn-map-icon',html:'<span style="display:block;width:24px;height:24px;background:#9e2b25;border:2px solid #fff;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.35)"><span style="display:block;width:8px;height:8px;margin:6px auto;background:#fff;border-radius:50%"></span></span>',iconSize:[28,28],iconAnchor:[14,26]});
    const popup=document.createElement('div');
    const title=document.createElement('strong');title.textContent=p.name;popup.append(title);
    const catLabel=p.category?CATEGORY_LABELS[p.category]:'';
    if(catLabel){popup.append(document.createElement('br'));const c=document.createElement('span');c.textContent=catLabel;popup.append(c)}
    if(p.address){popup.append(document.createElement('br'));const a=document.createElement('span');a.textContent=p.address;popup.append(a)}
    if(p.hours){popup.append(document.createElement('br'));const h=document.createElement('span');h.textContent='المواعيد: '+p.hours;popup.append(h)}
    if(p.phone){popup.append(document.createElement('br'));const ph=document.createElement('span');ph.textContent='الهاتف: '+p.phone;popup.append(ph)}
    popup.append(document.createElement('br'));
    const link=document.createElement('a');link.href=`/catalog/${p.id}`;link.textContent='تفاصيل المكان';popup.append(link);
    L.marker([p.latitude!,p.longitude!],{icon}).bindPopup(popup).addTo(map);
    bounds.push([p.latitude!,p.longitude!]);
   }
   if(bounds.length>1)map.fitBounds(bounds as import('leaflet').LatLngBoundsExpression,{padding:[30,30]});
  }
  setup().catch(()=>{if(!disposed)setMessage('تعذّر تجهيز الخريطة. تقدر تتصفح الأماكن من القائمة.')});
  return ()=>{disposed=true;map?.remove()};
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 return <div style={{position:'relative'}}>
  <div ref={container} className="explore-map" style={{height:400,width:'100%'}} role="application" aria-label="خريطة الأماكن المنشورة في شبين الكوم"/>
  <span style={{position:'absolute',top:10,insetInlineStart:10,zIndex:500,background:'rgba(255,255,255,.92)',border:'1px solid rgba(0,0,0,.08)',borderRadius:999,padding:'4px 12px',fontSize:12,fontWeight:700,color:'#9e2b25',boxShadow:'0 1px 4px rgba(0,0,0,.18)',pointerEvents:'none'}}>شبين الكوم • المنوفية</span>
  {message?<p role="status">{message}</p>:located.length===0?<p role="status"><MapPin size={15}/> الخريطة جاهزة، وعلامات الأماكن هتظهر هنا لما أصحاب الأماكن يحددوا موقع أماكنهم وتتوافق عليها المراجعة.</p>:<p role="status">كل علامة على الخريطة لمكان منشور حدّد صاحبه موقعه ووافقت عليه المراجعة.</p>}
 </div>;
}
