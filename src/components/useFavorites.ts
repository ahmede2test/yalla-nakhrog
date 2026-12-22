'use client';
import {useSyncExternalStore} from 'react';
const key='yalla-demo-favorites-v1';let cache='';let values:number[]=[];
function read(){try{const s=localStorage.getItem(key)||'[]';if(s!==cache){cache=s;const parsed=JSON.parse(s);values=Array.isArray(parsed)?parsed.filter((x:unknown)=>typeof x==='number'):[]}}catch{cache='';values=[]}return values}
const empty:number[]=[];
function subscribe(cb:()=>void){window.addEventListener('storage',cb);window.addEventListener('yalla-favorites',cb);return()=>{window.removeEventListener('storage',cb);window.removeEventListener('yalla-favorites',cb)}}
export function useFavorites(){const ids=useSyncExternalStore(subscribe,read,()=>empty);function toggle(id:number){try{const current=read();localStorage.setItem(key,JSON.stringify(current.includes(id)?current.filter(x=>x!==id):[...current,id]));window.dispatchEvent(new Event('yalla-favorites'))}catch{/* browser storage unavailable */}}return {ids,toggle}}
