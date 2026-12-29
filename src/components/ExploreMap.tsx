'use client';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { useEffect, useRef, useState } from 'react';
import { LocateFixed, Maximize, Minus, Plus } from 'lucide-react';
import type { DemoPlace } from '@/lib/demo';
import { categoryIcon } from '@/lib/categories';
import { mapAvailable, mapTilerKey } from '@/lib/map';
import { MapPinOff } from 'lucide-react';
import type { Map as LeafletMap, MarkerClusterGroup } from 'leaflet';
type Bounds = {north:number;south:number;east:number;west:number};
export default function ExploreMap({places,onBoundsChange}:{places:DemoPlace[];onBoundsChange:(bounds:Bounds)=>void}) {
 const [ready,setReady]=useState(false);const [mapMessage,setMapMessage]=useState('');
 const container=useRef<HTMLDivElement>(null); const map=useRef<LeafletMap|null>(null); const cluster=useRef<MarkerClusterGroup|null>(null);
 useEffect(()=>{let disposed=false; let current:LeafletMap|null=null;
  async function setup(){if(!mapAvailable)return;const leaflet=await import('leaflet');const L=(leaflet as unknown as {default?:typeof import('leaflet')}).default ?? leaflet;(window as unknown as {L:typeof import('leaflet')}).L=L;await import('leaflet.markercluster');if(disposed||!container.current)return;
   current=L.map(container.current,{zoomControl:false}).setView([30.559,31.009],14);map.current=current;
   const tiles=L.tileLayer(`https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${encodeURIComponent(mapTilerKey)}`,{maxZoom:20,className:'yn-map-tiles',attribution:'&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'});tiles.on('tileerror',()=>setMapMessage('تعذّر تحميل خلفية الخريطة. تقدر تستخدم قائمة النتائج.'));tiles.addTo(current);
   cluster.current=L.markerClusterGroup();current.addLayer(cluster.current);setReady(true);
   const observer = new ResizeObserver(()=>current?.invalidateSize());observer.observe(container.current); current.once('unload',()=>observer.disconnect());
   const update=()=>{if(!current)return;const b=current.getBounds();onBoundsChange({north:b.getNorth(),south:b.getSouth(),east:b.getEast(),west:b.getWest()})};current.on('moveend',update);update();
  } setup().catch((error)=>{console.error('Map initialization failed:', error);if(container.current)container.current.textContent='تعذّر تحميل الخريطة. استخدم قائمة النتائج.'});return()=>{disposed=true; current?.remove();map.current=null;cluster.current=null};
 },[onBoundsChange]);
 useEffect(()=>{if(!mapAvailable)return;let disposed=false;async function add(){const leaflet=await import('leaflet');const L=(leaflet as unknown as {default?:typeof import('leaflet')}).default ?? leaflet;if(disposed||!cluster.current)return;cluster.current.clearLayers();places.forEach(p=>{const icon=L.divIcon({className:'demo-map-icon',html:`<img src="${categoryIcon(p.category)}" width="24" height="24" alt="" />`,iconSize:[34,34],iconAnchor:[17,17]});const popup=document.createElement('span');popup.textContent=`${p.name} — مثال توضيحي`;L.marker([p.lat,p.lng],{icon}).bindPopup(popup).addTo(cluster.current!)});}add();return()=>{disposed=true}},[places,ready]);
 if(!mapAvailable)return <div className="map-unavailable" role="status"><MapPinOff size={34}/><strong>الخريطة قريباً</strong><p>بنجهّز الخريطة، وتقدر تتصفح الأماكن من القائمة لحد ما تكون متاحة.</p></div>;
 return <div className="map-frame"><div className="explore-map" ref={container} aria-label="خريطة تفاعلية لمواقع افتراضية"/><div className="map-extra"><button aria-label="تكبير الخريطة" onClick={()=>map.current?.zoomIn()}><Plus size={17}/></button><button aria-label="تصغير الخريطة" onClick={()=>map.current?.zoomOut()}><Minus size={17}/></button><button aria-label="ملء الشاشة" onClick={()=>{if(container.current?.requestFullscreen)container.current.requestFullscreen().catch(()=>setMapMessage('عرض ملء الشاشة غير متاح.'));else setMapMessage('عرض ملء الشاشة غير متاح.')}}><Maximize size={17}/></button><button aria-label="تحديد موقعي" onClick={()=>{if(!navigator.geolocation){setMapMessage('تحديد الموقع غير متاح على المتصفح.');return;}navigator.geolocation.getCurrentPosition(position=>{map.current?.setView([position.coords.latitude,position.coords.longitude],14);setMapMessage('تم الانتقال لموقعك التقريبي.');},()=>setMapMessage('لم نتمكن من الحصول على إذن الموقع.'));}}><LocateFixed size={17}/></button></div>{mapMessage&&<div className="map-message" role="status">{mapMessage}</div>}</div>;
}
