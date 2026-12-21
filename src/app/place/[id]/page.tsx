import { notFound } from 'next/navigation';
import { places } from '@/lib/demo';
import PlaceDetail from '@/components/PlaceDetail';
export function generateStaticParams(){ return places.map(p=>({id:String(p.id)})); }
export async function generateMetadata({params}:{params:Promise<{id:string}>}){const {id}=await params;const p=places.find(x=>String(x.id)===id);return {title:p?`${p.name} (مثال) | يلا نخرج`:'مكان غير موجود | يلا نخرج'};}
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;const p=places.find(x=>String(x.id)===id);if(!p)notFound();return <PlaceDetail place={p}/>;}
