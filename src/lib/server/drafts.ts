import 'server-only';
import { createClient } from '@supabase/supabase-js';
import {createHash,randomBytes} from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { z } from 'zod';

// The API is explicitly opt-in for isolated staging only, never the default.
export function enabled(){return process.env.DRAFT_API_ENABLED === 'true' && !!process.env.SUPABASE_URL && !!process.env.SUPABASE_PUBLISHABLE_KEY && !!process.env.DATABASE_URL;}
const uuid = z.string().uuid();
export const draftId = uuid;
export const draftInput = z.object({name:z.string().trim().min(1).max(120),category:z.enum(['restaurant','cafe','entertainment']),description:z.string().trim().max(3000).default('')}).strict();
export type DraftInput = z.infer<typeof draftInput>;

export const stageCookieName='__Host-yn-stage';
export function stageOrigin():string|null{
  try{const raw=process.env.STAGING_AUTH_ORIGIN;if(!raw)return null;const u=new URL(raw);return u.protocol==='https:' && raw===u.origin ? u.origin : null}catch{return null}
}
export function stageAuthEnabled(){return enabled() && process.env.REVIEW_API_ENABLED==='true' && process.env.STAGING_AUTH_ENABLED==='true' && !!stageOrigin()}
export function registrationEnabled(){return process.env.ACCOUNT_SIGNUP_ENABLED==='true' && stageAuthEnabled()}
export function allowedStageOrigin(req:Request){return !!stageOrigin() && req.headers.get('origin')===stageOrigin()}
function cookieSession(req:Request):string|null{
  if(!stageAuthEnabled())return null;
  if(!['GET','HEAD'].includes(req.method.toUpperCase())&&!allowedStageOrigin(req))return null;
  const matches=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(stageCookieName+'='));
  if(matches.length!==1)return null;
  const token=matches[0].slice(stageCookieName.length+1);
  return /^[A-Za-z0-9_-]{43}$/.test(token)?token:null;
}
export async function verifiedUser(req:Request): Promise<string|null>{
  const auth=req.headers.get('authorization');
  const match=auth?.match(/^Bearer ([A-Za-z0-9._-]{1,4096})$/);
  // A malformed Authorization header never falls back to a cookie.
  const session=auth ? null : cookieSession(req);
  const token=auth ? match?.[1] : session ? await sessionAccessToken(session) : null;
  if(!token)return null;
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const {data,error}=await client.auth.getUser(token);
  return !error && data.user && uuid.safeParse(data.user.id).success ? data.user.id : null;
}

let pool:Pool|undefined;
function getPool(){
  if(!pool){
    const url=new URL(process.env.DATABASE_URL!);
    if(url.protocol!=='postgres:' && url.protocol!=='postgresql:')throw new Error('Invalid database protocol');
    // Do not let connection-string options override TLS verification.
    for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(key);
    pool=new Pool({connectionString:url.toString(),ssl:{rejectUnauthorized:true},max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});
  }
  return pool;
}
// Cookie holds an opaque random handle, never a Supabase token. All operations fail
// closed if the private session store is unavailable; access tokens are sensitive.
function sessionHash(handle:string){return createHash('sha256').update(handle).digest('hex')}
export async function createStagingSession(token:string,seconds:number):Promise<string>{
 const handle=randomBytes(32).toString('base64url');
 const db=await getPool().connect();
 let discard=false;
 try{
  await db.query('BEGIN');
  await db.query('DELETE FROM app_private.staging_sessions WHERE expires_at <= now()');
  await db.query("INSERT INTO app_private.staging_sessions(session_hash,access_token,expires_at) VALUES($1,$2,now()+($3 * interval '1 second'))",[sessionHash(handle),token,seconds]);
  await db.query('COMMIT');
  return handle;
 }catch(error){try{await db.query('ROLLBACK')}catch{discard=true}throw error}finally{db.release(discard)}
}
async function sessionAccessToken(handle:string):Promise<string|null>{
 const result=await getPool().query('SELECT access_token FROM app_private.staging_sessions WHERE session_hash=$1 AND expires_at>now()',[sessionHash(handle)]);
 return result.rows[0]?.access_token??null;
}
export async function deleteStagingSession(req:Request):Promise<void>{
 const handle=cookieSession(req);
 if(handle)await getPool().query('DELETE FROM app_private.staging_sessions WHERE session_hash=$1',[sessionHash(handle)]);
}
// Global, shared staging-only cap before password authentication. Fails closed on DB errors.
export async function consumeStagingSigninQuota():Promise<boolean>{
  const result=await getPool().query('SELECT app_private.consume_staging_signin_quota() AS allowed');
  return result.rows[0]?.allowed===true;
}
// Read-only public catalog transaction, never privileged queries from caller input.
export async function withPublicCatalog<T>(operation:(db:PoolClient)=>Promise<T>):Promise<T>{
 const db=await getPool().connect();let discard=false;
 try{await db.query('BEGIN READ ONLY');await db.query('SET LOCAL ROLE anon');const result=await operation(db);await db.query('COMMIT');return result}
 catch(error){try{await db.query('ROLLBACK')}catch{discard=true}throw error}finally{db.release(discard)}
}
export async function withUser<T>(userId:string, operation:(db:PoolClient)=>Promise<T>):Promise<T>{
  const db=await getPool().connect();
  let discard=false;
  try{
    await db.query('BEGIN');
    // Authentication comes from Supabase getUser, never from a client-supplied user ID.
    await db.query('SET LOCAL ROLE authenticated');
    await db.query("SELECT set_config('request.jwt.claims', $1, true)",[JSON.stringify({sub:userId,role:'authenticated'})]);
    const result=await operation(db);
    await db.query('COMMIT');
    return result;
  }catch(error){try{await db.query('ROLLBACK')}catch{discard=true}throw error}finally{db.release(discard)}
}
const columns='id, name, category, description, status, created_at, updated_at';
export async function listDrafts(userId:string){return withUser(userId,async db=>(await db.query(`SELECT ${columns} FROM app_private.place_drafts WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 50`,[userId])).rows)}
export async function createDraft(userId:string,draft:DraftInput){return withUser(userId,async db=>(await db.query(`INSERT INTO app_private.place_drafts (owner_id,name,category,description) VALUES ($1,$2,$3,$4) RETURNING ${columns}`,[userId,draft.name,draft.category,draft.description])).rows[0])}
export async function updateDraft(userId:string,id:string,draft:DraftInput){return withUser(userId,async db=>(await db.query(`UPDATE app_private.place_drafts SET name=$1,category=$2,description=$3,updated_at=now() WHERE id=$4 AND owner_id=$5 RETURNING ${columns}`,[draft.name,draft.category,draft.description,id,userId])).rows[0]??null)}
export async function deleteDraft(userId:string,id:string){return withUser(userId,async db=>(await db.query('DELETE FROM app_private.place_drafts WHERE id=$1 AND owner_id=$2 RETURNING id',[id,userId])).rowCount===1)}

export function json(data:unknown,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
export async function readJson(req:Request){
  if((req.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase()!=='application/json')return null;
  if(!req.body)return null;
  const reader=req.body.getReader();let bytes=0;const chunks:Uint8Array[]=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>8192){await reader.cancel();return null}chunks.push(value)}}finally{reader.releaseLock()}
  const input=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){input.set(chunk,offset);offset+=chunk.length}
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(input)) as unknown}catch{return null}
}
export async function readDraft(req:Request){const parsed=draftInput.safeParse(await readJson(req));return parsed.success?parsed.data:null}


// Durable per-account limit; verified identity is required before consuming quota.
export async function authorizeUser(req:Request):Promise<string|Response>{
 const user=await verifiedUser(req);
 if(!user)return json({error:'يلزم تسجيل الدخول'},401);
 const allowed=await withUser(user,async db=>(await db.query('SELECT app_private.consume_request_quota() AS allowed')).rows[0]?.allowed===true);
 if(!allowed){const response=json({error:'طلبات كثيرة، حاول مرة أخرى بعد دقيقة'},429);response.headers.set('Retry-After','60');return response}
 return user;
}
