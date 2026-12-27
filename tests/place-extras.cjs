const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

function loadTs(file) {
  const src = fs.readFileSync(file, 'utf8');
  const js = ts.transpileModule(src, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const m = {exports: {}};
  new Function('module', 'exports', 'require', js)(m, m.exports, require);
  return m.exports;
}

const oh = loadTs('src/lib/opening-hours.ts');
const vid = loadTs('src/lib/video.ts');
const amen = loadTs('src/lib/amenities.ts');

// --- Opening hours: computed in Africa/Cairo (Dec = UTC+2) ---
// 2026-12-26 is a Saturday. 08:00Z = 10:00 Cairo.
const satMorningCairo = new Date('2026-12-26T08:00:00Z');
const sunEarlyCairo = new Date('2026-12-26T22:30:00Z'); // 00:30 Sunday Cairo
assert.deepEqual(oh.computeOpenStatus(null, satMorningCairo).state, 'unknown');
assert.deepEqual(oh.computeOpenStatus({always24: true}, satMorningCairo).state, 'always');
assert.deepEqual(oh.computeOpenStatus({from: '09:00', to: '23:00'}, satMorningCairo).state, 'open');
assert.deepEqual(oh.computeOpenStatus({from: '09:00', to: '23:00'}, sunEarlyCairo).state, 'closed');
// Overnight 18:00-02:00 started Saturday, now 01:30 Sunday Cairo: yesterday allowed (Sat=6)
assert.deepEqual(oh.computeOpenStatus({from: '18:00', to: '02:00', days: [6]}, sunEarlyCairo).state, 'open');
// Sundays-only hours are closed on Saturday morning
assert.deepEqual(oh.computeOpenStatus({from: '09:00', to: '23:00', days: [7]}, satMorningCairo).state, 'closed');
// Midnight closing written as 24:00 (CSV/API entry) must still compute:
// Sat 22:00 Cairo is inside 09:00-24:00; Sun 00:30 Cairo is already closed.
assert.deepEqual(oh.computeOpenStatus({from: '09:00', to: '24:00'}, new Date('2026-12-26T20:00:00Z')).state, 'open');
assert.deepEqual(oh.computeOpenStatus({from: '09:00', to: '24:00'}, sunEarlyCairo).state, 'closed');
assert.deepEqual(oh.computeOpenStatus({from: '00:00', to: '24:00'}, satMorningCairo).state, 'open');
// Missing from/to never guesses
assert.deepEqual(oh.computeOpenStatus({from: '09:00'}, satMorningCairo).state, 'unknown');
assert.match(oh.describeOpeningHours({always24: true}), /٢٤/);
assert.match(oh.describeOpeningHours({from: '09:00', to: '23:00', days: [6, 7]}), /السبت/);

// --- YouTube extraction ---
assert.equal(vid.extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
assert.equal(vid.extractYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=9'), 'dQw4w9WgXcQ');
assert.equal(vid.extractYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
assert.equal(vid.extractYouTubeId('https://vimeo.com/123456'), null);
assert.equal(vid.extractYouTubeId(''), null);
assert.equal(vid.extractYouTubeId(null), null);

// --- WhatsApp Egyptian mobiles ---
assert.equal(amen.whatsappLink('01000000001'), 'https://wa.me/201000000001');
assert.equal(amen.whatsappLink('+201012345678'), 'https://wa.me/201012345678');
assert.equal(amen.whatsappLink('12345'), null);
assert.equal(amen.whatsappLink(''), null);

// --- Wiring: server validation, owner form, public routes ---
const live = fs.readFileSync('src/lib/server/live.ts', 'utf8');
assert.match(live, /extrasInput/, 'live journey validates the optional extras');
assert.match(live, /p_video_url/, 'live journey saves video through yn_place_save');
assert.match(live, /normalizeVideoUrl/, 'live journey canonicalizes youtube urls');
const owner = fs.readFileSync('src/components/OwnerWorkspace.tsx', 'utf8');
assert.match(owner, /فيديو يوتيوب/, 'owner form has the optional video field');
assert.match(owner, /المنيو \(اختياري\)/, 'owner form has the optional menu editor');
assert.match(owner, /مفتوح على مدار الساعة/, 'owner form has structured hours controls');
assert.match(owner, /opening_hours/, 'owner form sends structured opening hours');
for (const route of [
  'src/app/api/places/[id]/reviews/route.ts',
  'src/app/api/places/[id]/report/route.ts',
  'src/app/api/admin/reports/route.ts',
]) assert.ok(fs.existsSync(route), `route exists: ${route}`);
const adminPage = fs.readFileSync('src/app/admin/page.tsx', 'utf8');
assert.match(adminPage, /AdminReports/, 'admin page mounts the reports inbox');

console.log('place extras guard checks passed (opening hours, youtube, whatsapp, wiring)');
