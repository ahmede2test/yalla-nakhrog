import {NextRequest} from 'next/server';
import {accountConfiguration,accountResponse,hasPwChangeMarker,pwChangeMarkerClear} from '@/lib/server/account-session-client';
import {liveEnabled,liveSession,liveRpcState,liveTryComplete} from '@/lib/server/live';

export const runtime='nodejs';
export const dynamic='force-dynamic';
// Explicit unlock after a fresh login that followed a password change made
// through this site (short-lived marker cookie set by
// /api/account/password). The database function additionally verifies the
// session was created after pw_changed_at. Without the marker — e.g. a
// plain login with a temporary password — this endpoint only reports the
// current state and never attempts completion.
export async function POST(req:NextRequest){
 if(!liveEnabled())return accountResponse({error:'الخدمة غير متاحة'},503);
 const config=accountConfiguration(req);
 if(!config)return accountResponse({error:'الخدمة غير متاحة'},503);
 if(req.headers.get('origin')!==config.origin)return accountResponse({error:'الطلب غير مسموح'},403);
 const session=await liveSession(req);
 if(!session)return accountResponse({error:'يلزم تسجيل الدخول'},401);
 try{
  const canComplete=hasPwChangeMarker(req);
  const completed=canComplete?await liveTryComplete(session.token):false;
  const state=await liveRpcState(session.token);
  return accountResponse({completed,mustChange:state.must_change,role:state.role},200,canComplete?[...session.updates,pwChangeMarkerClear]:session.updates);
 }catch{return accountResponse({error:'تعذّر التحقق من حالة الحساب'},503,session.updates)}
}
