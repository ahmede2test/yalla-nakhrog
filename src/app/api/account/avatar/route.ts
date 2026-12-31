import {NextRequest} from 'next/server';
import {accountResponse} from '@/lib/server/account-session-client';
import {mfaSession} from '@/lib/server/account-mfa';

export const runtime='nodejs';
export const dynamic='force-dynamic';

const MAX=2*1024*1024;
const TYPES=new Map([['image/jpeg','jpg'],['image/png','png'],['image/webp','webp']]);

function publicUrl(path:string){
 const base=process.env.SUPABASE_URL;
 if(!base)return '';
 return `${base}/storage/v1/object/public/avatars/${path}`;
}

// رفع صورة البروفايل: الصورة بتتصغّر في المتصفح الأول، والسيرفر بيرفعها
// للمستخدم نفسه بس (مسار باسم معرّفه) عبر سياسات التخزين.
export async function POST(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 const uid=session.user.id;
 try{
  const form=await req.formData().catch(()=>null);
  const file=form?.get('file');
  if(!(file instanceof File))return accountResponse({error:'مفيش صورة مرفوعة'},400,session.updates);
  const ext=TYPES.get(file.type);
  if(!ext)return accountResponse({error:'الصيغة المسموحة: JPG أو PNG أو WebP'},415,session.updates);
  if(file.size>MAX)return accountResponse({error:'حجم الصورة كبير — أقصى حد ٢ ميجابايت'},413,session.updates);
  const bytes=new Uint8Array(await file.arrayBuffer());
  const path=`${uid}/avatar-${Date.now()}.${ext}`;
  const up=await session.client.storage.from('avatars').upload(path,bytes,{contentType:file.type,upsert:false,cacheControl:'31536000'});
  if(up.error)return accountResponse({error:'تعذّر رفع الصورة'},503,session.updates);
  const saved=await session.client.rpc('yn_profile_avatar',{p_path:path});
  if(saved.error)return accountResponse({error:'تعذّر حفظ الصورة'},503,session.updates);
  return accountResponse({ok:true,avatarUrl:publicUrl(path)},200,session.updates);
 }catch{return accountResponse({error:'تعذّر رفع الصورة'},503)}
}

export async function DELETE(req:NextRequest){
 const session=await mfaSession(req);
 if(!session.ok)return accountResponse({error:session.error},session.status);
 try{
  const saved=await session.client.rpc('yn_profile_avatar',{p_path:''});
  if(saved.error)return accountResponse({error:'تعذّر حذف الصورة'},503,session.updates);
  return accountResponse({ok:true},200,session.updates);
 }catch{return accountResponse({error:'تعذّر حذف الصورة'},503)}
}
