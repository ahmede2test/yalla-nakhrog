import {notFound} from 'next/navigation';
import PlaceDetail from '@/components/PlaceDetail';
import {demoPlaces} from '@/lib/server/demo-store';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;const place=(await demoPlaces()).find(p=>String(p.id)===id);if(!place)notFound();return <PlaceDetail place={place}/>}
