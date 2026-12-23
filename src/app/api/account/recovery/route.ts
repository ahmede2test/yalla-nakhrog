import {json} from '@/lib/server/drafts';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Email recovery is outside the closed beta; manual recovery is not implemented yet.
export async function POST(){
 return json({error:'استعادة كلمة السر غير متاحة حاليًا؛ تواصل مع مسؤول التجربة.'},503);
}
