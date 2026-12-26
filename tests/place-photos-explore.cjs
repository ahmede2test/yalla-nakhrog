const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (f) => fs.readFileSync(f, 'utf8');

// --- Photos migration contract ---
const migration = read('supabase/migrations/20261226160000_place_photos.sql');
for (const t of ['app_private.draft_images', 'app_private.submission_images', 'app_private.place_images']) {
  assert.match(migration, new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), t + ' table');
}
for (const fn of ['yn_draft_image_add', 'yn_draft_image_list', 'yn_draft_image_remove', 'yn_draft_image_data', 'yn_submission_image_data', 'yn_place_image_data']) {
  assert.match(migration, new RegExp('function public\\.' + fn + '\\('), fn + ' rpc');
}
assert.match(migration, /insert into app_private\.submission_images/, 'submit snapshots photos');
assert.match(migration, /delete from app_private\.place_images where place_id = sub\.place_id/, 'approve replaces published photos');
assert.match(migration, /insert into app_private\.place_images\(place_id, image_data, position\)/, 'approve copies photos');
assert.match(migration, /'image_count', \(select count\(\*\)::integer from app_private\.place_images/, 'catalog image_count');
assert.match(migration, /'image_count', \(select count\(\*\)::integer from app_private\.submission_images/, 'review queue image_count');
assert.match(migration, /p\.published is not null and p\.deleted_at is null/, 'public image only for published places');
assert.match(migration, /grant execute on function public\.yn_place_image_data\(uuid, integer\) to anon, authenticated/, 'public image grant');
assert.match(migration, /create schema if not exists app_private;/, 'private schema created (absent on live project)');
assert.match(migration, /revoke all on app_private\.draft_images from public, anon, authenticated/, 'draft images locked down');

// --- Live images server helper + routes ---
const liveImages = read('src/lib/server/live-images.ts');
assert.match(liveImages, /yn_draft_image_add/);
assert.match(liveImages, /yn_draft_image_data/);
assert.match(liveImages, /yn_submission_image_data/);
assert.match(liveImages, /yn_place_image_data/);
assert.match(liveImages, /readPlaceImage\(req\)/, 'uploads normalized server-side');
assert.match(liveImages, /Buffer\.from\(rec\.data_b64, 'base64'\)/, 'rpc base64 decoded');
const draftImagesRoute = read('src/app/api/drafts/[id]/images/route.ts');
assert.match(draftImagesRoute, /liveEnabled\(\)\)return liveDraftImages\(req,'list'/);
assert.match(draftImagesRoute, /liveDraftImages\(req,'create'/);
const draftImageRoute = read('src/app/api/drafts/[id]/images/[imageId]/route.ts');
assert.match(draftImageRoute, /liveDraftImage\(req,'get'/);
assert.match(draftImageRoute, /liveDraftImage\(req,'remove'/);
assert.ok(fs.existsSync('src/app/api/places/[id]/image/route.ts'), 'public place image route exists');
assert.match(read('src/app/api/places/[id]/image/route.ts'), /placeImageResponse/);
assert.ok(fs.existsSync('src/app/api/review/image/[submissionId]/route.ts'), 'admin submission image route exists');
assert.match(read('src/app/api/review/image/[submissionId]/route.ts'), /liveSubmissionImage/);
assert.match(read('src/app/owner/page.tsx'), /imagesEnabled enabled sessionPath="\/api\/account\/session" live/, 'live owner enables photos');

// --- Catalog payloads carry the count ---
assert.match(read('src/lib/server/production-catalog.ts'), /image_count:z\.number\(\)\.int\(\)\.min\(0\)\.optional\(\)/);
assert.match(read('src/lib/server/production-catalog.ts'), /imageCount:p\.image_count\?\?0/);
assert.match(read('src/lib/server/live.ts'), /image_count:z\.number\(\)\.int\(\)\.min\(0\)\.optional\(\)/, 'live review/submission schemas carry image_count');

// --- Modern map ---
const catalogMap = read('src/components/CatalogMap.tsx');
assert.match(catalogMap, /markerClusterGroup/, 'clustering enabled');
assert.match(catalogMap, /yn-photo-marker/, 'photo markers');
assert.match(catalogMap, /\/api\/places\/\$\{p\.id\}\/image\?n=0/, 'marker photo URL');
assert.match(catalogMap, /onBoundsChange/, 'bounds reporting for search-as-you-move');
assert.match(catalogMap, /onSelectPlace/, 'marker click syncs to card');
assert.match(catalogMap, /scrollWheelZoom:false/);
assert.match(catalogMap, /maxBounds:\[\[30\.15,30\.55\],\[30\.95,31\.55\]\]/);

// --- Modern explore layout ---
const exploreClient = read('src/components/ExploreClient.tsx');
assert.match(exploreClient, /explore-modern/, 'three-column layout');
assert.match(exploreClient, /map-move-toggle/, 'search-as-you-move toggle');
assert.match(exploreClient, /البحث أثناء تحريك الخريطة/);
assert.match(exploreClient, /FavoriteButton/, 'favorite hearts on cards');
assert.match(exploreClient, /reviewed-media/, 'photo media block');
assert.match(exploreClient, /imageCount\?\?0\)>0/, 'real photo when present, placeholder otherwise');
assert.match(exploreClient, /is-highlighted/, 'card-marker highlight sync');
assert.match(read('src/components/ReviewedExplore.tsx'), /ExploreClient/, 'reviewed explore delegates to client layout');

// --- Detail + review photos ---
assert.match(read('src/app/catalog/[id]/page.tsx'), /catalog-detail-gallery/, 'detail gallery');
assert.match(read('src/components/ReviewTest.tsx'), /review-thumbs/, 'admin review thumbnails');
assert.match(read('src/components/ReviewTest.tsx'), /\/api\/review\/image\/\$\{row\.id\}/);

// --- Guide / add-place / footer redesign ---
const guide = read('src/app/guide/page.tsx');
assert.match(guide, /الأسئلة الشائعة/, 'guide FAQ heading');
assert.match(guide, /faq-item/, 'guide FAQ accordion');
assert.match(guide, /guide-feature/, 'guide feature cards');
assert.match(guide, /استكشف الأماكن الآن/, 'guide CTA');
assert.match(read('src/app/add-place/page.tsx'), /addplace-hero/, 'add-place visual hero');
assert.match(read('src/app/add-place/page.tsx'), /addplace-steps/, 'add-place steps');
assert.match(read('src/app/add-place/page.tsx'), /ابدأ إضافة مكانك/);
assert.match(read('src/components/SiteFooter.tsx'), /site-footer/, 'footer component');
assert.match(read('src/app/layout.tsx'), /<SiteFooter\/>/, 'layout renders footer');
assert.match(read('src/app/globals.css'), /body:has\(\.account-page-split\) \.site-footer\{display:none\}/, 'footer hidden on immersive account pages');
assert.match(read('src/app/globals.css'), /\.yn-photo-marker img\{/, 'photo marker styles');
assert.match(read('src/app/globals.css'), /\.explore-modern\{display:grid/, 'explore grid styles');

console.log('place photos + modern explore guard checks passed');
