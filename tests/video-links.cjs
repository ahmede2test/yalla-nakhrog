'use strict';
// Guard for PR #69: owners can LINK a place video from anywhere — YouTube,
// Vimeo, or a direct https media file — and it plays inside the place page.
// Classification/normalization are runtime-checked against the real helper.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
function loadTs(file) {
  const js = ts.transpileModule(read(file), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const m = {exports: {}};
  new Function('module', 'exports', 'require', js)(m, m.exports, require);
  return m.exports;
}
const vid = loadTs('src/lib/video.ts');

assert.deepEqual(vid.classifyVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), {kind: 'youtube', id: 'dQw4w9WgXcQ'});
assert.deepEqual(vid.classifyVideoUrl('https://youtu.be/dQw4w9WgXcQ?t=9'), {kind: 'youtube', id: 'dQw4w9WgXcQ'});
assert.deepEqual(vid.classifyVideoUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ'), {kind: 'youtube', id: 'dQw4w9WgXcQ'});
assert.deepEqual(vid.classifyVideoUrl('https://vimeo.com/123456789'), {kind: 'vimeo', id: '123456789'});
assert.deepEqual(vid.classifyVideoUrl('https://player.vimeo.com/video/123456789'), {kind: 'vimeo', id: '123456789'});
assert.deepEqual(vid.classifyVideoUrl('https://example.com/media/clip.mp4'), {kind: 'direct', url: 'https://example.com/media/clip.mp4'});
assert.deepEqual(vid.classifyVideoUrl('https://cdn.example.com/a/b.webm?token=x'), {kind: 'direct', url: 'https://cdn.example.com/a/b.webm?token=x'});
assert.deepEqual(vid.classifyVideoUrl('https://files.example.com/movie.mov'), {kind: 'direct', url: 'https://files.example.com/movie.mov'});
assert.equal(vid.normalizeVideoUrl('https://youtu.be/dQw4w9WgXcQ'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
assert.equal(vid.normalizeVideoUrl('https://player.vimeo.com/video/42'), 'https://vimeo.com/42');
assert.equal(vid.normalizeVideoUrl('https://example.com/media/clip.mp4'), 'https://example.com/media/clip.mp4');
assert.equal(vid.normalizeVideoUrl('http://example.com/clip.mp4'), null, 'plain-http links are rejected');
assert.equal(vid.normalizeVideoUrl('https://example.com/page.html'), null, 'web pages are not video links');
assert.equal(vid.normalizeVideoUrl(''), null);
assert.equal(vid.normalizeVideoUrl(null), null);
assert.equal(vid.extractYouTubeId('https://vimeo.com/123456'), null, 'legacy YouTube extractor untouched');

assert.match(read('src/lib/server/live.ts'), /normalizeVideoUrl/, 'save path normalizes every accepted link kind');
const detail = read('src/app/catalog/[id]/page.tsx');
assert.match(detail, /classifyVideoUrl/, 'place page classifies the stored link');
assert.match(detail, /videoLink\.url/, 'direct-file links render a player');
assert.match(detail, /vimeoEmbedUrl/, 'vimeo links render the player embed');
const cfg = read('next.config.ts');
assert.match(cfg, /player\.vimeo\.com/, 'CSP allows the vimeo player frame');
assert.match(cfg, /media-src 'self' blob: https:/, 'CSP allows https direct media playback');
const owner = read('src/components/OwnerWorkspace.tsx');
assert.match(owner, /لينك فيديو المكان/, 'owner form labels the video link field');
assert.match(owner, /فيديو يوتيوب/, 'owner hint still names the YouTube option');
assert.match(read('src/components/ReviewTest.tsx'), /classifyVideoUrl/, 'review preview understands direct links');

console.log('video links guard checks passed');
