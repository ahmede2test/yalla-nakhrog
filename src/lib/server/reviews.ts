import 'server-only';
import {z} from 'zod';
import {extrasEnabled} from './draft-extras';
import {enabled,withUser} from './drafts';
export function reviewEnabled(){return enabled() && process.env.REVIEW_API_ENABLED === 'true'}
export const submissionInput=z.object({draftId:z.string().uuid()}).strict();
export const decisionInput=z.object({decision:z.enum(['approved','rejected']),note:z.string().trim().max(1000).optional()}).strict().refine(data=>data.decision!=='rejected'||!!data.note,{message:'سبب الرفض مطلوب'});
const fields='id, draft_id, name, category, description, address, hours, latitude, longitude, status, decision_note, submitted_at, reviewed_at';
export async function ownSubmissions(userId:string){return withUser(userId,async db=>(await db.query(`SELECT ${fields} FROM app_private.place_submissions WHERE owner_id=$1 ORDER BY submitted_at DESC LIMIT 50`,[userId])).rows)}
export async function submitDraft(userId:string,draftId:string){return withUser(userId,async db=>(await db.query(`INSERT INTO app_private.place_submissions(owner_id,draft_id) VALUES($1,$2) RETURNING ${fields}`,[userId,draftId])).rows[0])}
export async function reviewQueue(userId:string){return withUser(userId,async db=>{
 const role=await db.query('SELECT 1 FROM app_private.reviewers WHERE user_id=$1',[userId]);if(!role.rowCount)return null;
 const rows=(await db.query(`SELECT ${fields} FROM app_private.place_submissions WHERE status='pending' AND owner_id <> $1 ORDER BY submitted_at ASC LIMIT 50`,[userId])).rows;
 if(extrasEnabled() && rows.length){const extras=await db.query('select submission_id,branches,offers from app_private.submission_extras where submission_id=any($1::uuid[])',[rows.map(row=>row.id)]);const byId=new Map(extras.rows.map(x=>[x.submission_id,x]));return rows.map(row=>({...row,extras:byId.get(row.id)??null}))}return rows;
})}
export async function decideSubmission(userId:string,id:string,decision:'approved'|'rejected',note:string){return withUser(userId,async db=>{
 const role=await db.query('SELECT 1 FROM app_private.reviewers WHERE user_id=$1',[userId]);if(!role.rowCount)return {authorized:false,submission:null};
 const result=await db.query(`UPDATE app_private.place_submissions SET status=$1,reviewer_id=$2,decision_note=$3 WHERE id=$4 AND status='pending' AND owner_id <> $2 RETURNING ${fields}`,[decision,userId,note||null,id]);
 return {authorized:true,submission:result.rows[0]??null};
})}
