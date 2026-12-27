'use strict';
// Guard for owner place media files (menu file + video, PR #66): signed
// direct-to-storage uploads, RPC attach/get/remove, snapshot-gated public
// streaming routes, owner + review UI, and the detail-page viewers.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const lib = read('src/lib/server/place-media.ts');
assert.match(lib, /createSignedUploadUrl/, 'uploads are signed direct-to-storage');
assert.match(lib, /yn_draft_media_attach/, 'attach goes through the RPC');
assert.match(lib, /yn_draft_media_remove/, 'remove goes through the RPC');
assert.match(lib, /yn_place_media/, 'public serve re-checks approved snapshot');
assert.match(lib, /yn_submission_media/, 'review preview is owner/admin gated');
assert.match(lib, /50 \* 1024 \* 1024/, 'video cap is 50MB');
assert.match(lib, /10 \* 1024 \* 1024/, 'menu cap is 10MB');

for (const r of ['src/app/api/media/sign-upload/route.ts', 'src/app/api/drafts/[id]/media/route.ts',
                 'src/app/api/places/[id]/menu-file/route.ts', 'src/app/api/places/[id]/video/route.ts',
                 'src/app/api/review/media/[submissionId]/route.ts']) {
  assert.ok(fs.existsSync(path.join(__dirname, '..', r)), 'route exists: ' + r);
}

const ui = read('src/components/OwnerPlaceFiles.tsx');
assert.match(ui, /sign-upload/, 'owner UI signs the upload first');
assert.match(ui, /ملف المنيو/, 'owner UI shows the menu-file block');
assert.match(ui, /فيديو المكان/, 'owner UI shows the video block');

const ws = read('src/components/OwnerWorkspace.tsx');
assert.match(ws, /OwnerPlaceFiles/, 'workspace wires the media files UI');

const detail = read('src/app/catalog/[id]/page.tsx');
assert.match(detail, /getPublishedMedia/, 'detail page loads published media state');
assert.match(detail, /pd-video-file/, 'uploaded video renders in the profile');
assert.match(detail, /pd-menu-frame/, 'menu file renders in the menu tab');
assert.match(detail, /publishedMedia\.menuMime/, 'menu tab shows for file-only menus');

const review = read('src/components/ReviewTest.tsx');
assert.match(review, /SubmissionMedia/, 'review UI previews attached media');

const migration = read('supabase/migrations/20261226180000_place_media_files.sql');
assert.match(migration, /place-menus/, 'migration creates the menus bucket');
assert.match(migration, /place-videos/, 'migration creates the videos bucket');
assert.match(migration, /trg_yn_snapshot_media/, 'migration snapshots media on submit');
assert.match(migration, /storage\.foldername/, 'migration locks writes to the owner folder');

console.log('place media guard checks passed');
