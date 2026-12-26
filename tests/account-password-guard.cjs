// Guard checks for the forced password-change flow and the signed-in
// account dashboard. Source-level assertions on purpose: the live routes
// need the production Supabase project, so the contract that matters
// (no completion without the marker, dashboard always offers a voluntary
// password change) is pinned here and verified in the deployed browser.
const fs=require('node:fs'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');

const client=read('src/lib/server/account-session-client.ts');
assert.match(client,/pwChangeMarkerCookie='__Host-yn-pw-changed'/);
assert.match(client,/pwChangeMarkerSet:CookieUpdate=\{name:pwChangeMarkerCookie,value:'1',options:\{maxAge:600\}\}/);
assert.match(client,/export function hasPwChangeMarker\(req:NextRequest\)/);

const passwordRoute=read('src/app/api/account/password/route.ts');
// The marker is set in exactly one place: successful site password change.
assert.equal((passwordRoute.match(/pwChangeMarkerSet/g)||[]).length,2,'marker set import + use only');
assert.match(passwordRoute,/\[...updates,pwChangeMarkerSet\]/);

const sessionRoute=read('src/app/api/account/session/route.ts');
// Completion is attempted only when must_change AND the marker is present.
assert.match(sessionRoute,/if\(account\.must_change&&canComplete\)\{/);
assert.match(sessionRoute,/stateFromToken\(data\.session\.access_token,data\.user\.email,hasPwChangeMarker\(req\)\)/);
assert.match(sessionRoute,/stateFromToken\(data\.session\.access_token,checked\.data\.user\.email,hasPwChangeMarker\(req\)\)/);
// Marker is consumed (cleared) together with the attempt.
assert.match(sessionRoute,/attempted\?\[\.\.\.updates,pwChangeMarkerClear\]:updates/);
// The signed-in user's own email is reported for the dashboard identity.
assert.match(sessionRoute,/email\?:string/);
// Logout always clears the marker.
assert.match(sessionRoute,/signOut\(\{scope:'local'\}\)[\s\S]*?pwChangeMarkerClear/);

const markerRoute=read('src/app/api/account/pw-marker/route.ts');
// Recovery (browser-direct Auth change) grants the marker only for a
// verified session whose account is currently must_change.
assert.match(markerRoute,/getUser\(data\.data\.accessToken\)/);
assert.match(markerRoute,/if\(!state\.must_change\)return accountResponse\(\{error:'الحساب مفعّل بالفعل'\},409\);/);
assert.match(markerRoute,/\[pwChangeMarkerSet\]/);
const recovery=read('src/components/AccountRecovery.tsx');
assert.match(recovery,/tokenRef\.current=data\.session\.access_token/);
assert.match(recovery,/fetch\('\/api\/account\/pw-marker'/);

const completeRoute=read('src/app/api/account/complete-password/route.ts');
assert.match(completeRoute,/const canComplete=hasPwChangeMarker\(req\);/);
assert.match(completeRoute,/const completed=canComplete\?await liveTryComplete\(session\.token\):false;/);

const account=read('src/components/Account.tsx');
// Voluntary change is always reachable from the signed-in dashboard...
assert.match(account,/variant="voluntary"/);
assert.match(account,/setShowPasswordChange\(v=>!v\)/);
assert.match(account,/غيّر كلمة السر الحالية في أي وقت/);
// ...while the mandatory gate keeps its wording and logout escape hatch.
assert.match(account,/غيّر كلمة السر المؤقتة/);
assert.match(account,/variant\?:'mandatory'\|'voluntary'/);
// Clear dashboard: role identity, email and the three destination cards.
assert.match(account,/account-role-badge/);
assert.match(account,/مدير الموقع/);
assert.match(account,/href="\/admin"/);
assert.match(account,/href="\/owner"/);
assert.match(account,/href="\/explore"/);
assert.match(account,/typeof data\.email==='string'\?data\.email:''/);
assert.match(account,/typeof result\.email==='string'\?result\.email:email/);
// The staging-only signed view is preserved for the staging backend.
assert.match(account,/أنت مسجل الدخول على الموقع/);

const migration=read('supabase/migrations/20261226140000_password_change_guard.sql');
assert.match(migration,/session_user = 'supabase_auth_admin'/);
assert.match(migration,/pw_changed_at=null/);
assert.match(migration,/pw_changed_at=clock_timestamp\(\)/);

console.log('account password guard checks passed');
