'use strict';
// Guard for PR #67: the chat speaks only the approved Arabic design
// (no leftover English reference strings), and the homepage discover rail
// is centered and auto-advances one card every 30 seconds when the places
// overflow the viewport.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

function walk(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const allSrc = walk(path.join(root, 'src')).filter((f) => /\.(ts|tsx)$/.test(f));
for (const f of allSrc) {
  const body = fs.readFileSync(f, 'utf8');
  assert.doesNotMatch(body, /Say hello|Post a reply/, 'no reference-chat English leftovers in ' + path.relative(root, f));
}

const chat = read('src/components/ThreadChat.tsx');
assert.match(chat, /سلّم على/, 'welcome greeting is the approved Arabic');
assert.match(chat, /وهتوصل لصاحب المكان/, 'visitor subtitle present');
assert.match(chat, /اكتب رسالتك/, 'composer placeholder present');
assert.match(read('src/components/PlaceChat.tsx'), /chat-avatar/, 'visitor modal keeps the place avatar header');
assert.match(read('src/components/OwnerThreads.tsx'), /ThreadChat/, 'owner inbox reuses the same chat component');

const sug = read('src/components/SuggestedPlaces.tsx');
assert.match(sug, /30000/, 'rail auto-advances every 30 seconds');
assert.match(sug, /is-centered/, 'rail centers itself when cards fit');
assert.doesNotMatch(sug, /0\.055/, 'old continuous drift removed');

assert.match(read('src/components/Home.tsx'), /realResults\.slice\(0,24\)/, 'homepage rail shows up to 24 places');

const css = read('src/app/globals.css');
assert.match(css, /PR #67/, 'css PR #67 block present');
assert.match(css, /\.sug-track\.is-centered\{justify-content:center\}/, 'css centers the rail when it fits');
assert.match(css, /\.chat-send:disabled\{[^}]*#ffd9c2/, 'send button rests in the approved peach state');

console.log('chat discover motion guard checks passed');
