import 'server-only';
import {withUser,enabled} from './drafts';
import {normalizePlaceImage,MAX_INPUT_BYTES} from './place-image.cjs';
export function placeImagesEnabled(){return process.env.VERCEL_ENV!=='production'&&enabled()&&process.env.DRAFT_IMAGES_ENABLED==='true'}
// Enforce the limit while streaming; Content-Length can be absent or incorrect.
export async function readPlaceImage(req:Request):Promise<Buffer|null>{
 const media=(req.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase();
 if(!['image/jpeg','image/png'].includes(media)||!req.body)return null;
 const declared=Number(req.headers.get('content-length'));
 if(Number.isFinite(declared)&&declared>MAX_INPUT_BYTES)return null;
 const reader=req.body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_INPUT_BYTES){await reader.cancel();return null}chunks.push(value)}}finally{reader.releaseLock()}
 try{return await normalizePlaceImage(Buffer.concat(chunks,size))}catch{return null}
}
export async function listPlaceImages(user:string,draft:string){return withUser(user,async db=>(await db.query('select id from app_private.draft_images where owner_id=$1 and draft_id=$2 order by created_at,id',[user,draft])).rows)}
export async function addPlaceImage(user:string,draft:string,data:Buffer){return withUser(user,async db=>(await db.query('insert into app_private.draft_images(owner_id,draft_id,image_data) values($1,$2,$3) returning id',[user,draft,data])).rows[0])}
export async function getPlaceImage(user:string,draft:string,id:string){return withUser(user,async db=>(await db.query('select image_data from app_private.draft_images where owner_id=$1 and draft_id=$2 and id=$3',[user,draft,id])).rows[0]?.image_data as Buffer|undefined)}
export async function deletePlaceImage(user:string,draft:string,id:string){return withUser(user,async db=>(await db.query('delete from app_private.draft_images where owner_id=$1 and draft_id=$2 and id=$3 returning id',[user,draft,id])).rowCount===1)}
