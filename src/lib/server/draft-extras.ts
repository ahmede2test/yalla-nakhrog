import 'server-only';
import {z} from 'zod';
import {enabled,withUser} from './drafts';
export const extrasEnabled=()=>enabled()&&process.env.DRAFT_EXTRAS_ENABLED==='true';
const day=z.iso.date();
export const extraInput=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('branch'),name:z.string().trim().min(1).max(120),address:z.string().trim().min(1).max(500)}).strict(),
 z.object({kind:z.literal('offer'),title:z.string().trim().min(1).max(120),description:z.string().trim().max(1000),starts_on:day,ends_on:day}).strict().refine(x=>x.ends_on>=x.starts_on,{message:'invalid dates'})
]);
type Extra=z.infer<typeof extraInput>;
export async function listExtras(user:string,draft:string){return withUser(user,async db=>{
 const parent=await db.query('select id from app_private.place_drafts where id=$1 and owner_id=$2',[draft,user]);if(!parent.rowCount)return null;
 const branches=(await db.query('select id,name,address from app_private.draft_branches where draft_id=$1 and owner_id=$2 order by created_at,id',[draft,user])).rows;
 const offers=(await db.query("select id,title,description,to_char(starts_on,'YYYY-MM-DD') starts_on,to_char(ends_on,'YYYY-MM-DD') ends_on from app_private.draft_offers where draft_id=$1 and owner_id=$2 order by created_at,id",[draft,user])).rows;
 return {branches,offers};
})}
export async function addExtra(user:string,draft:string,data:Extra){return withUser(user,async db=>{
 if(data.kind==='branch')return (await db.query('insert into app_private.draft_branches(owner_id,draft_id,name,address) values($1,$2,$3,$4) returning id',[user,draft,data.name,data.address])).rows[0];
 return (await db.query('insert into app_private.draft_offers(owner_id,draft_id,title,description,starts_on,ends_on) values($1,$2,$3,$4,$5,$6) returning id',[user,draft,data.title,data.description,data.starts_on,data.ends_on])).rows[0];
})}
export async function updateExtra(user:string,draft:string,id:string,data:Extra){return withUser(user,async db=>{
 const r=data.kind==='branch'?await db.query('update app_private.draft_branches set name=$1,address=$2 where owner_id=$3 and draft_id=$4 and id=$5 returning id',[data.name,data.address,user,draft,id]):await db.query('update app_private.draft_offers set title=$1,description=$2,starts_on=$3,ends_on=$4 where owner_id=$5 and draft_id=$6 and id=$7 returning id',[data.title,data.description,data.starts_on,data.ends_on,user,draft,id]);return r.rowCount===1;
})}
export async function deleteExtra(user:string,draft:string,id:string,kind:'branch'|'offer'){return withUser(user,async db=>{
 const q=kind==='branch'?'delete from app_private.draft_branches where owner_id=$1 and draft_id=$2 and id=$3 returning id':'delete from app_private.draft_offers where owner_id=$1 and draft_id=$2 and id=$3 returning id';return (await db.query(q,[user,draft,id])).rowCount===1;
})}
