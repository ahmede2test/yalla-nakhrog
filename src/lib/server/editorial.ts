import 'server-only';
import {z} from 'zod';
import {withUser,enabled} from './drafts';

// Editorial remains independently disabled unless the isolated test environment opts in.
export function editorialEnabled(){return enabled() && process.env.REVIEW_API_ENABLED==='true' && process.env.EDITORIAL_API_ENABLED==='true'}
export const candidateInput=z.object({name:z.string().trim().min(1).max(120),category:z.enum(['restaurant','cafe','entertainment']),address:z.string().trim().max(300).default(''),description:z.string().trim().max(3000).default(''),source_note:z.string().trim().max(1000).default('')}).strict();
export const editorialSubmissionInput=z.object({candidateId:z.string().uuid()}).strict();
export type CandidateInput=z.infer<typeof candidateInput>;
const candidateFields='id, name, category, address, description, source_note, status, created_at, updated_at';
const submissionFields='id, candidate_id, name, category, address, description, source_note, status, decision_note, submitted_at, reviewed_at';
export async function listCandidates(user:string){return withUser(user,async db=>{
 if(!(await db.query('SELECT 1 FROM app_private.editorial_editors WHERE user_id=$1',[user])).rowCount)return null;
 return (await db.query(`SELECT ${candidateFields} FROM app_private.editorial_place_candidates WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 50`,[user])).rows;
})}
export async function createCandidate(user:string,data:CandidateInput){return withUser(user,async db=>{
 if(!(await db.query('SELECT 1 FROM app_private.editorial_editors WHERE user_id=$1',[user])).rowCount)return null;
 return (await db.query(`INSERT INTO app_private.editorial_place_candidates(owner_id,name,category,address,description,source_note) VALUES($1,$2,$3,$4,$5,$6) RETURNING ${candidateFields}`,[user,data.name,data.category,data.address,data.description,data.source_note])).rows[0];
})}
export async function updateCandidate(user:string,id:string,data:CandidateInput){return withUser(user,async db=>{
 if(!(await db.query('SELECT 1 FROM app_private.editorial_editors WHERE user_id=$1',[user])).rowCount)return {authorized:false,candidate:null};
 const candidate=(await db.query(`UPDATE app_private.editorial_place_candidates SET name=$1,category=$2,address=$3,description=$4,source_note=$5,updated_at=now() WHERE id=$6 AND owner_id=$7 RETURNING ${candidateFields}`,[data.name,data.category,data.address,data.description,data.source_note,id,user])).rows[0]??null;
 return {authorized:true,candidate};
})}
export async function editorialOwnSubmissions(user:string){return withUser(user,async db=>{
 if(!(await db.query('SELECT 1 FROM app_private.editorial_editors WHERE user_id=$1',[user])).rowCount)return null;
 return (await db.query(`SELECT ${submissionFields} FROM app_private.editorial_submissions WHERE owner_id=$1 ORDER BY submitted_at DESC LIMIT 50`,[user])).rows;
})}
export async function submitCandidate(user:string,id:string){return withUser(user,async db=>{
 if(!(await db.query('SELECT 1 FROM app_private.editorial_editors WHERE user_id=$1',[user])).rowCount)return null;
 return (await db.query(`INSERT INTO app_private.editorial_submissions(owner_id,candidate_id) VALUES($1,$2) RETURNING ${submissionFields}`,[user,id])).rows[0];
})}
export async function editorialQueue(user:string){return withUser(user,async db=>{
 if(!(await db.query('SELECT 1 FROM app_private.reviewers WHERE user_id=$1',[user])).rowCount)return null;
 return (await db.query(`SELECT ${submissionFields} FROM app_private.editorial_submissions WHERE status='pending' AND owner_id<>$1 ORDER BY submitted_at ASC LIMIT 50`,[user])).rows;
})}
export async function editorialDecide(user:string,id:string,decision:'approved'|'rejected',note:string){return withUser(user,async db=>{
 if(!(await db.query('SELECT 1 FROM app_private.reviewers WHERE user_id=$1',[user])).rowCount)return {authorized:false,submission:null};
 const submission=(await db.query(`UPDATE app_private.editorial_submissions SET status=$1,reviewer_id=$2,decision_note=$3 WHERE id=$4 AND status='pending' AND owner_id<>$2 RETURNING ${submissionFields}`,[decision,user,note||null,id])).rows[0]??null;
 return {authorized:true,submission};
})}

// Publisher identity comes from the verified session, and is enforced in SQL.
export function publicationEnabled(){return editorialEnabled() && process.env.CATALOG_MANAGE_ENABLED==='true'}
export async function publicationQueue(user:string){return withUser(user,async db=>(await db.query('SELECT * FROM app_private.publication_queue()')).rows)}
export async function publishSubmission(user:string,id:string){return withUser(user,async db=>(await db.query('SELECT app_private.publish_approved_submission($1) AS id',[id])).rows[0].id)}
export async function setPublicationVisibility(user:string,id:string,visible:boolean){return withUser(user,async db=>(await db.query('SELECT app_private.set_catalog_visibility($1,$2) AS updated',[id,visible])).rows[0]?.updated===true)}
