import 'server-only';
import {z} from 'zod';
import type {DemoPlace} from '@/lib/demo';
import {demoData} from '@/lib/demo';
import {readTestDemoRows} from './drafts';
const image=z.string().regex(/^\/images\/(restaurant|cafe|fun)(-[23])?\.webp$/);
const place=z.object({id:z.number().int().min(1).max(30),name:z.string().min(1).max(120),english:z.string().max(200),category:z.enum(['مطاعم','كافيهات','ترفيه']),subtype:z.string().max(100),address:z.string().max(500),area:z.string().max(100),image,gallery:z.array(image).min(1).max(3),description:z.string().max(3000),lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180),rating:z.number().min(0).max(5),reviews:z.number().int().min(0),hours:z.string().max(500),offer:z.string().max(500),features:z.array(z.string().max(100)).max(20)}).strict();
// Opt-in is for the protected test project only. When enabled, DB failure never
// falls back to source-code fixtures, avoiding a misleading success state.
export async function demoPlaces():Promise<DemoPlace[]>{
 if(process.env.DEMO_DATABASE_ENABLED!=='true')return demoData.list();
 if(!process.env.DATABASE_URL)throw new Error('Test demo database unavailable');
 return (await readTestDemoRows()).map(r=>place.parse(r.details));
}
