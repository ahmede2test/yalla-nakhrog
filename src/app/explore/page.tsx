import {redirect} from 'next/navigation';
export default async function ExplorePage({searchParams}:{searchParams:Promise<{q?:string|string[]}>}){const {q}=await searchParams;redirect(typeof q==='string'&&q.trim()?`/catalog?${new URLSearchParams({q:q.trim().slice(0,120)}).toString()}`:'/catalog');}
