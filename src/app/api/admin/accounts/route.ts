import {NextRequest} from 'next/server';
import {liveClient,liveSession} from '@/lib/server/live';
import {accountResponse} from '@/lib/server/account-session-client';

// Admin-only roster: yn_admin_accounts() itself re-checks the caller is a
// fresh, unlocked admin (aal2 when a verified MFA factor exists), so this
// route only needs a valid live session. Emails never leave the RPC for
// non-admins: it throws 42501 and we answer 403 with no account data.
export async function GET(request: NextRequest){
  const session=await liveSession(request);
  if(!session)return accountResponse({error:'تسجيل الدخول مطلوب لإدارة الحسابات'},401);
  try{
    const {data,error}=await liveClient(session.token).rpc('yn_admin_accounts');
    if(error)return accountResponse({error:'غير مصرح'},error.code==='42501'?403:503,session.updates);
    const accounts=Array.isArray(data)?data:[];
    return accountResponse(accounts.map((row:any)=>({
      userId:String(row.user_id||''),
      email:String(row.email||''),
      role:row.role==='admin'?'admin':'owner',
      mustChange:row.must_change===true,
      createdAt:typeof row.created_at==='string'?row.created_at:null,
      placesCount:typeof row.places_count==='number'?row.places_count:0
    })),200,session.updates);
  }catch{
    return accountResponse({error:'تعذّر تحميل قائمة الحسابات'},503,session.updates);
  }
}
