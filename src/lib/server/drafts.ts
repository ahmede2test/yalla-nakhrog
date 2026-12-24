import {providerFetch} from '@/lib/server/provider-fetch';
import supabaseCA from './supabase-ca.json';
import {isSupabasePoolerHost} from './supabase-pooler-host.cjs';
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import {createHash,randomBytes} from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { z } from 'zod';
import {cleanDraftName,cleanDraftDescription} from '../draft-text';
import {productionRuntime} from './environment-gate';

// The API is explicitly opt-in for isolated staging only, never the default.
export function enabled(){return !productionRuntime() && process.env.DRAFT_API_ENABLED === 'true' && !!process.env.SUPABASE_URL && !!process.env.SUPABASE_PUBLISHABLE_KEY && !!process.env.DATABASE_URL;}
const uuid = z.string().uuid();
export const draftId = uuid;
export const draftInput = z.object({name:z.string().transform((value,ctx)=>{const clean=cleanDraftName(value);if(clean===null){ctx.addIssue({code:'custom',message:'Invalid name'});return z.NEVER}return clean}),category:z.enum(['restaurant','cafe','entertainment']),description:z.string().transform((value,ctx)=>{const clean=cleanDraftDescription(value);if(clean===null){ctx.addIssue({code:'custom',message:'Invalid description'});return z.NEVER}return clean}).default(''),address:z.string().trim().max(500).default(''),hours:z.string().trim().max(500).default(''),latitude:z.number().finite().min(-90).max(90).nullable().default(null),longitude:z.number().finite().min(-180).max(180).nullable().default(null)}).strict().refine(data=>(data.latitude===null)===(data.longitude===null));
export type DraftInput = z.infer<typeof draftInput>;

export const stageCookieName='__Host-yn-stage';
export function stageOrigin():string|null{
  try{const raw=process.env.STAGING_AUTH_ORIGIN;if(!raw)return null;const u=new URL(raw);return u.protocol==='https:' && raw===u.origin ? u.origin : null}catch{return null}
}
// Auth can be trialled without exposing draft or review APIs. Still staging-only.
export function stageAuthEnabled(){return !productionRuntime() && process.env.STAGING_AUTH_ENABLED==='true' && !!process.env.SUPABASE_URL && !!process.env.SUPABASE_PUBLISHABLE_KEY && !!process.env.DATABASE_URL && !!stageOrigin()}
// The flag is only an operator assertion about the provider configuration;
// it does not verify direct Supabase enforcement or represent production auth.
export function stagingLoginCaptchaRequired(){return process.env.STAGING_LOGIN_CAPTCHA_REQUIRED==='true'}
export function stagingLoginEnabled(){return stageAuthEnabled() && (!stagingLoginCaptchaRequired() || (process.env.SUPABASE_CAPTCHA_ENFORCED==='true' && !!process.env.TURNSTILE_SITE_KEY))}
export function registrationEnabled(){return process.env.ACCOUNT_SIGNUP_ENABLED==='true' && process.env.SUPABASE_CAPTCHA_ENFORCED==='true' && !!process.env.TURNSTILE_SITE_KEY && stageAuthEnabled()}
export function allowedStageOrigin(req:Request){return !!stageOrigin() && req.headers.get('origin')===stageOrigin()}
function cookieSession(req:Request):string|null{
  if(!stageAuthEnabled())return null;
  if(!['GET','HEAD'].includes(req.method.toUpperCase())&&!allowedStageOrigin(req))return null;
  const matches=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(stageCookieName+'='));
  if(matches.length!==1)return null;
  const token=matches[0].slice(stageCookieName.length+1);
  return /^[A-Za-z0-9_-]{43}$/.test(token)?token:null;
}
export async function verifiedSession(req:Request): Promise<{userId:string;accessToken:string}|null>{
  // Authenticate the opaque site session server-side; never accept an Authorization header from a caller.
  if(req.headers.has('authorization'))return null;
  const session=cookieSession(req);
  const stored=session ? await sessionAccessToken(session) : null;
  if(!stored)return null;
  const client=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
  const {data,error}=await client.auth.getUser(stored.access_token);
  return !error && data.user && uuid.safeParse(data.user.id).success && stored.user_id===data.user.id
    ? {userId:data.user.id,accessToken:stored.access_token}:null;
}
export async function verifiedUser(req:Request):Promise<string|null>{return (await verifiedSession(req))?.userId??null}

let pool:Pool|undefined;
function getPool(){
  if(!pool){
    const url=new URL(process.env.DATABASE_URL!);
    if(url.protocol!=='postgres:' && url.protocol!=='postgresql:')throw new Error('Invalid database protocol');
    // Do not let connection-string options override TLS verification.
    for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(key);
    // Supabase's public pooler uses its own root CA. Verify both the chain and
    // hostname; other hosts retain Node's normal CA store (including test CAs).
    const useSupabaseCA = isSupabasePoolerHost(url.hostname);
    const ssl = useSupabaseCA ? {rejectUnauthorized:true,ca:supabaseCA.certificate} : {rejectUnauthorized:true};
    pool=new Pool({connectionString:url.toString(),ssl,max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});
  }
  return pool;
}
// Cookie holds an opaque random handle, never a Supabase token. All operations fail
// closed if the private session store is unavailable; access tokens are sensitive.
function sessionHash(handle:string){return createHash('sha256').update(handle).digest('hex')}
// Capture database time before password authentication, so an overlapping password change fails closed.
export async function signinStartedAt():Promise<string>{const r=await getPool().query('SELECT clock_timestamp()::text AS started_at');return r.rows[0].started_at}
export async function createStagingSession(token:string,seconds:number,userId:string,startedAt:string):Promise<string>{
 const handle=randomBytes(32).toString('base64url');
 const db=await getPool().connect();
 let discard=false;
 try{
  await db.query('BEGIN');
  // FOR SHARE serializes against password updates, including the revocation trigger.
  const user=await db.query('SELECT app_private.staging_lock_user_if_unchanged($1,$2::timestamptz) AS allowed',[userId,startedAt]);
  if(user.rows[0]?.allowed!==true)throw new Error('User unavailable or password changed during sign-in');
  await db.query('DELETE FROM app_private.staging_sessions WHERE expires_at <= now()');
  await db.query("INSERT INTO app_private.staging_sessions(session_hash,access_token,expires_at,user_id) VALUES($1,$2,now()+($3 * interval '1 second'),$4)",[sessionHash(handle),token,seconds,userId]);
  await db.query('COMMIT');
  return handle;
 }catch(error){try{await db.query('ROLLBACK')}catch{discard=true}throw error}finally{db.release(discard)}
}
async function sessionAccessToken(handle:string):Promise<{access_token:string;user_id:string}|null>{
 const result=await getPool().query('SELECT access_token,user_id FROM app_private.staging_sessions WHERE session_hash=$1 AND expires_at>now()',[sessionHash(handle)]);
 return result.rows[0]??null;
}
// Delete first: access to site APIs stops even if the external logout request fails.
export async function deleteStagingSession(req:Request):Promise<string|null>{
 const handle=cookieSession(req);
 if(!handle)return null;
 const result=await getPool().query('DELETE FROM app_private.staging_sessions WHERE session_hash=$1 RETURNING access_token',[sessionHash(handle)]);
 return result.rows[0]?.access_token??null;
}
// Global, shared staging-only cap before password authentication. Fails closed on DB errors.
export async function consumeStagingSigninQuota():Promise<boolean>{
  const result=await getPool().query('SELECT app_private.consume_staging_signin_quota() AS allowed');
  return result.rows[0]?.allowed===true;
}
// Isolated preview role can execute only the explicitly granted demo reader.
export async function readTestDemoRows(){
 if(process.env.DEMO_DATABASE_ENABLED!=='true'||!process.env.DATABASE_URL)throw new Error('Demo database unavailable');
 return (await getPool().query('select details from app_catalog.test_demo_places()')).rows;
}
// A narrowly scoped public reader for owner publications. The database login has
// EXECUTE only on these reviewed functions, never direct owner-table access.
export async function readVisibleOwnerPublications(id?:string){
 if(!process.env.DATABASE_URL)throw new Error('Database unavailable');
 const db=await getPool().connect();let discard=false;
 try{await db.query('BEGIN READ ONLY');const rows=id===undefined
   ?(await db.query('select * from app_catalog.prototype_owner_places()')).rows
   :(await db.query('select * from app_catalog.prototype_owner_detail($1)',[id])).rows;
  await db.query('COMMIT');return rows;
 }catch(error){try{await db.query('ROLLBACK')}catch{discard=true}throw error}finally{db.release(discard)}
}
// A detail read returns only the reviewed visible snapshot, including hours.
export async function readReviewedOwnerDetail(id:string){
 if(!process.env.DATABASE_URL)throw new Error('Database unavailable');
 const db=await getPool().connect();let discard=false;
 try{await db.query('BEGIN READ ONLY');const rows=(await db.query('select * from app_catalog.reviewed_place_detail($1)',[id])).rows;await db.query('COMMIT');return rows}
 catch(error){try{await db.query('ROLLBACK')}catch{discard=true}throw error}finally{db.release(discard)}
}
// Limited reader can invoke only the reviewed-snapshot search; no role switching.
export async function searchVisibleOwnerPublications(query:string,category:string,offset:number){
 if(!process.env.DATABASE_URL)throw new Error('Database unavailable');
 const db=await getPool().connect();let discard=false;
 try{await db.query('BEGIN READ ONLY');const rows=(await db.query('select * from app_catalog.reviewed_place_search($1,$2,$3)',[query,category,offset])).rows;await db.query('COMMIT');return rows}
 catch(error){try{await db.query('ROLLBACK')}catch{discard=true}throw error}finally{db.release(discard)}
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
const columns='id, name, category, description, address, hours, latitude, longitude, status, created_at, updated_at';
export async function listDrafts(userId:string){return withUser(userId,async db=>(await db.query(`SELECT ${columns} FROM app_private.place_drafts WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 50`,[userId])).rows)}
export async function createDraft(userId:string,draft:DraftInput){return withUser(userId,async db=>(await db.query(`INSERT INTO app_private.place_drafts (owner_id,name,category,description,address,hours,latitude,longitude) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${columns}`,[userId,draft.name,draft.category,draft.description,draft.address,draft.hours,draft.latitude,draft.longitude])).rows[0])}
export async function updateDraft(userId:string,id:string,draft:DraftInput){return withUser(userId,async db=>(await db.query(`UPDATE app_private.place_drafts SET name=$1,category=$2,description=$3,address=$4,hours=$5,latitude=$6,longitude=$7,updated_at=now() WHERE id=$8 AND owner_id=$9 RETURNING ${columns}`,[draft.name,draft.category,draft.description,draft.address,draft.hours,draft.latitude,draft.longitude,id,userId])).rows[0]??null)}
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
