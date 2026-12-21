import type { Metadata } from 'next';
import Explore from '@/components/Explore';
export const metadata: Metadata = { title:'استكشف شبين الكوم | يلا نخرج', description:'استكشف أمثلة للمطاعم والكافيهات والخروجات في شبين الكوم.' };
export default function ExplorePage(){return <Explore/>}
