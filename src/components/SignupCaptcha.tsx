'use client';
import {useEffect,useRef,useState} from 'react';

type Turnstile={render:(container:HTMLElement,options:{sitekey:string;callback:(token:string)=>void;'expired-callback':()=>void;'error-callback':()=>void})=>string;remove:(id:string)=>void};
declare global {interface Window {turnstile?:Turnstile}}
let scriptPromise:Promise<void>|undefined;
function loadTurnstile(){
 if(window.turnstile)return Promise.resolve();
 if(!scriptPromise){scriptPromise=new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.onload=()=>window.turnstile?resolve():reject(new Error('CAPTCHA unavailable'));script.onerror=()=>reject(new Error('CAPTCHA unavailable'));document.head.appendChild(script)}).catch(error=>{scriptPromise=undefined;throw error})}
 return scriptPromise;
}
export default function SignupCaptcha({siteKey,onToken}:{siteKey:string;onToken:(token:string)=>void}){
 const container=useRef<HTMLDivElement>(null);const [failed,setFailed]=useState(false);
 useEffect(()=>{let active=true;let id:string|undefined;onToken('');loadTurnstile().then(()=>{if(!active||!container.current||!window.turnstile)return;id=window.turnstile.render(container.current,{sitekey:siteKey,callback:token=>onToken(token),'expired-callback':()=>onToken(''),'error-callback':()=>{onToken('');setFailed(true)}})}).catch(()=>{if(active)setFailed(true)});return()=>{active=false;if(id)window.turnstile?.remove(id);onToken('')}},[siteKey,onToken]);
 return <div><div ref={container}/>{failed&&<p role="alert">تعذّر تحميل التحقق. حدّث الصفحة وحاول مرة أخرى.</p>}</div>;
}
