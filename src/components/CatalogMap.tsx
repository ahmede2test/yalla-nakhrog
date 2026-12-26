'use client';
import {useEffect,useRef,useState} from 'react';
import {MapPin} from 'lucide-react';

export type MapPlace={id:string;name:string;address:string;latitude?:number|null;longitude?:number|null};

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
   const center:import('leaflet').LatLngExpression=located.length?[located[0].latitude!,located[0].longitude!]:[30.559,31.009];
   map=L.map(container.current,{zoomControl:true}).setView(center,located.length?14:12);
   const tiles=key
    ?L.tileLayer(`https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}`,{maxZoom:20,attribution:'&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'})
    :L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'});
   tiles.on('tileerror',()=>{if(!disposed)setMessage('تعذّر تحميل خلفية الخريطة. تقدر تتصفح الأماكن من القائمة.')});
   tiles.addTo(map);
   const bounds:import('leaflet').LatLngExpression[]=[];
   for(const p of located){
    const icon=L.divIcon({className:'demo-map-icon',html:'<span style="font-size:22px;line-height:1">📍</span>',iconSize:[24,24],iconAnchor:[12,22]});
    const popup=document.createElement('div');
    const title=document.createElement('strong');title.textContent=p.name;popup.append(title);
    if(p.address){popup.append(document.createElement('br'));const a=document.createElement('span');a.textContent=p.address;popup.append(a)}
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
 return <div>
  <div ref={container} className="explore-map" style={{height:360,width:'100%'}} role="application" aria-label="خريطة الأماكن المنشورة"/>
  {message?<p role="status">{message}</p>:located.length===0?<p role="status"><MapPin size={15}/> الخريطة جاهزة، وعلامات الأماكن هتظهر هنا لما أصحاب الأماكن يحددوا موقع أماكنهم وتتوافق عليها المراجعة.</p>:<p role="status">علامة 📍 لكل مكان منشور ليه موقع محدد.</p>}
 </div>;
}
