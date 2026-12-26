import {createClient} from '@supabase/supabase-js';
import {NextRequest} from 'next/server';
import {z} from 'zod';
import {json,readJson} from '@/lib/server/drafts';
import {accountConfiguration,accountResponse} from '@/lib/server/account-session-client';
import {providerFetch} from '@/lib/server/provider-fetch';
import {liveEnabled} from '@/lib/server/live';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const input=z.object({email:z.string().trim().email().max(254)}).strict();
export async function POST(req:NextRequest){
 if(!liveEnabled())return json({error:'استعادة كلمة السر غير متاحة حاليًا؛ تواصل مع مسؤول التجربة.'},503);
 const config=accountConfiguration(req);
 if(!config)return accountResponse({error:'الخدمة غير متاحة'},503);
 if(req.headers.get('origin')!==config.origin)return accountResponse({error:'الطلب غير مسموح'},403);
 try{
  const value=input.safeParse(await readJson(req));
  if(!value.success)return accountResponse({error:'اكتب بريدًا إلكترونيًا صحيحًا'},400);
  const client=createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:providerFetch}});
  const {error}=await client.auth.resetPasswordForEmail(value.data.email,{redirectTo:`${config.origin}/account/recovery`});
  if(error)console.error('Recovery email request rejected');
  // Generic response either way: never reveal whether the email exists.
  return accountResponse({message:'لو البريد مسجّل عندنا، هتوصلك رسالة فيها رابط لاختيار كلمة سر جديدة.'},202);
 }catch{console.error('Recovery unavailable');return accountResponse({error:'تعذّر إرسال رسالة الاستعادة حاليًا'},503)}
}
