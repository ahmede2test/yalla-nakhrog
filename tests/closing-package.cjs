'use strict';
// Guard for PR #70 (closing package): explore open-now/nearest, owner
// notifications + analytics, and place ownership claims — wired end to end
// (migration RPCs, API routes, beacon, workspace panels, admin inbox),
// plus the client-facing prices/roadmap/guide content.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
function loadTs(file) {
  const js = ts.transpileModule(read(file), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const m = {exports: {}};
  new Function('module', 'exports', 'require', js)(m, m.exports, require);
  return m.exports;
}

// --- geo helper (runtime) ---
const geo = loadTs('src/lib/geo.ts');
assert.equal(geo.haversineKm(30.5595, 31.0095, 30.5595, 31.0095), 0);
assert.ok(Math.abs(geo.haversineKm(0, 0, 0, 1) - 111.195) < 0.05, 'one degree of longitude at the equator');
const shebinSpan = geo.haversineKm(30.5595, 31.0095, 30.5701, 31.0205);
assert.ok(shebinSpan > 1.4 && shebinSpan < 1.8, 'cafe-to-restaurant span in Shebin is ~1.6km, got ' + shebinSpan);

// --- migration ---
const mig = read('supabase/migrations/20261226190000_closing_package.sql');
for (const t of ['place_events', 'owner_notification_reads', 'place_claims']) {
  assert.match(mig, new RegExp(t), 'migration creates ' + t);
}
for (const fn of ['yn_place_event', 'yn_owner_analytics', 'yn_owner_notifications', 'yn_notifications_mark_read', 'yn_place_claim_info', 'yn_place_claim_submit', 'yn_admin_claims', 'yn_claim_decide']) {
  assert.match(mig, new RegExp(fn), 'migration defines ' + fn);
}
assert.match(mig, /revoke execute/, 'functions are not public-executable by default');
assert.match(mig, /enable row level security/, 'new tables lock direct access');

// --- routes exist ---
for (const r of ['src/app/api/places/[id]/event/route.ts', 'src/app/api/places/[id]/claim-info/route.ts',
                 'src/app/api/places/[id]/claim/route.ts', 'src/app/api/owner/notifications/route.ts',
                 'src/app/api/owner/analytics/route.ts', 'src/app/api/admin/claims/route.ts',
                 'src/app/api/admin/claims/[id]/decide/route.ts']) {
  assert.ok(fs.existsSync(path.join(root, r)), 'route exists: ' + r);
}
const server = read('src/lib/server/closing-package.ts');
assert.match(server, /yn_place_event/, 'server records events through the RPC');
assert.match(server, /rateLimited/, 'event endpoint is rate-limited');
assert.match(server, /yn_claim_decide/, 'admin decide goes through the RPC');

// --- explore: open-now + nearest ---
const explore = read('src/components/ExploreClient.tsx');
assert.match(explore, /مفتوح الآن فقط/, 'open-now filter toggle present');
assert.match(explore, /الأقرب إليّ/, 'nearest sort option present');
assert.match(explore, /haversineKm/, 'explore sorts by real distance');
assert.match(explore, /geolocation/, 'nearest asks the browser for whenabouts on demand');
assert.match(explore, /visiblePlaces/, 'list and map share the filtered set');

// --- detail page analytics + claim ---
const detail = read('src/app/catalog/[id]/page.tsx');
assert.match(detail, /data-place-event="call"/, 'call actions are beaconed');
assert.match(detail, /data-place-event="directions"/, 'directions actions are beaconed');
assert.match(detail, /PlaceActionBeacon/, 'detail page mounts the beacon');
assert.match(detail, /ClaimPlace/, 'detail page mounts the ownership claim');
assert.match(read('src/components/ThreadChat.tsx'), /kind: 'message'/, 'visitor messages are counted');
assert.match(read('src/components/PlaceActionBeacon.tsx'), /data-place-event/, 'beacon delegates tagged clicks');

// --- owner workspace + admin ---
const ws = read('src/components/OwnerWorkspace.tsx');
assert.match(ws, /OwnerNotifications/, 'workspace shows the notification center');
assert.match(ws, /OwnerAnalytics/, 'workspace shows analytics');
assert.match(read('src/components/AdminReports.tsx'), /AdminClaims/, 'admin page shows the claims inbox');
assert.match(read('src/components/ClaimPlace.tsx'), /claim-info/, 'claim widget checks eligibility first');

// --- client-facing content: prices, roadmap, guide ---
const adv = read('src/app/advertise/page.tsx');
assert.match(adv, /٤٩٩ ج/, 'featured tier carries a concrete starting price');
assert.match(adv, /١٤٩٩ ج/, 'partner tier carries a concrete starting price');
assert.match(adv, /خطة التطوير/, 'advertise page carries the development plan');
const guide = read('src/app/guide/page.tsx');
assert.match(guide, /owner-guide/, 'guide has the step-by-step owner chapter');
assert.match(guide, /تنبيهاتك/, 'guide explains the notification center');
assert.match(guide, /أداء أماكنك/, 'guide explains owner analytics');

console.log('closing package guard checks passed');
