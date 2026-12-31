import {NextRequest} from 'next/server';
import {z} from 'zod';
import {readJson} from '@/lib/server/drafts';
import {accountResponse} from '@/lib/server/account-session-client';
import {mfaSession} from '@/lib/server/account-mfa';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const input=z.object({
 username:z.string().trim().max(30).optional(),
 displayName:z.string().trim().max(60).optional(),
 about:z.string().trim().max(500).optional(),
}).strict();

function avatarUrl(path:string){
 const base=process.env.SUPABASE_URL;
 if(!path||!base)return '';
 return `${base}/storage/v1/object/public/avatars/${path}`;
}

// بيانات الملف الشخصي للحساب المسجّل فقط (الـRPC بيقرأ صف المستخدم نفسه).
export async function GET(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 try{
  const {data,error}=await session.client.rpc('yn_profile_get');
  if(error)return accountResponse({error:'تعذّر قراءة بيانات الحساب'},error.code==='42501'?403:503,session.updates);
  const row=(data??{}) as Record<string,unknown>;
  return accountResponse({
   email:typeof row.email==='string'?row.email:'',
   role:row.role==='admin'?'admin':row.role==='owner'?'owner':'visitor',
   username:typeof row.username==='string'?row.username:'',
   displayName:typeof row.display_name==='string'?row.display_name:'',
   about:typeof row.about==='string'?row.about:'',
   avatarUrl:avatarUrl(typeof row.avatar_path==='string'?row.avatar_path:''),
   google:Array.isArray(row.providers)&&(row.providers as string[]).includes('google'),
   emailLogin:Array.isArray(row.providers)&&(row.providers as string[]).includes('email'),
  },200,session.updates);
 }catch{return accountResponse({error:'تعذّر قراءة بيانات الحساب'},503)}
}

export async function PATCH(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 try{
  const data=input.safeParse(await readJson(req));
  if(!data.success)return accountResponse({error:'تأكد من طول البيانات المدخلة'},400,session.updates);
  const {error}=await session.client.rpc('yn_profile_set',{
   p_username:data.data.username??null,
   p_display_name:data.data.displayName??null,
   p_about:data.data.about??null,
  });
  if(error){
   if(error.code==='23505')return accountResponse({error:'اسم المستخدم ده متاخد. جرّب اسم تاني.'},409,session.updates);
   if(error.code==='22023')return accountResponse({error:'اسم المستخدم لازم يكون ٣–٣٠ حرف إنجليزي/أرقام من غير مسافات.'},400,session.updates);
   return accountResponse({error:'تعذّر حفظ البيانات'},503,session.updates);
  }
  return accountResponse({ok:true},200,session.updates);
 }catch{return accountResponse({error:'تعذّر حفظ البيانات'},503)}
}
