import {notFound} from 'next/navigation';
import PlaceDetail from '@/components/PlaceDetail';
import {demoData} from '@/lib/demo';
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;const place=demoData.get(Number(id));if(!place)notFound();return <PlaceDetail place={place}/>}
