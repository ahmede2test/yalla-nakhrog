'use client';
import {useEffect} from 'react';

// Register the existing offline fallback without rendering an install banner or
// intercepting the browser's native installation behavior.
export default function ServiceWorkerRegistration(){
 useEffect(()=>{if('serviceWorker' in navigator)void navigator.serviceWorker.register('/sw.js').catch(()=>{})},[]);
 return null;
}
