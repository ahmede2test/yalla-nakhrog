import {json} from '@/lib/server/drafts';
import {catalogEnabled,publicCatalog} from '@/lib/server/catalog';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(){if(!catalogEnabled())return json({error:'الدليل الحقيقي غير مفعّل'},503);try{return json({places:await publicCatalog()})}catch{console.error('Catalog read failed');return json({error:'تعذرت العملية'},503)}}
