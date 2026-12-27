const fs = require('fs');
const assert = require('assert');
const read = (p) => fs.readFileSync(p, 'utf8');
const assertIncludes = (haystack, needle, msg) => assert(haystack.includes(needle), msg);

// Cover: truly edge-to-edge hero, clamped title, no back pill/arrow.
const detail = read('src/app/catalog/[id]/page.tsx');
assert(!detail.includes('catalog-back'), 'back pill removed from detail page');
assert(!detail.includes('<ArrowRight'), 'no back-arrow icons on the real detail page');
assertIncludes(detail, 'PlaceChat', 'chat CTA mounted on the cover');
assertIncludes(detail, 'pd-cover-bleed', 'full-bleed cover wrapper kept');

const css = read('src/app/globals.css');
assert(/\.pd-cover-wrap\{position:relative;width:100%\}/.test(css), 'cover wrap spans the full width');
assert(css.includes('clamp(260px,44vw,380px)'), 'hero is taller');
assert(css.includes('-webkit-line-clamp:2'), 'cover title clamped to two lines');
assert(css.includes('.chat-overlay'), 'chat modal styles present');
assert(css.includes('.pd-cover-cta.is-chat'), 'chat CTA style present');

// Chat client: button + modal + polling thread; never calls RPCs directly.
const placeChat = read('src/components/PlaceChat.tsx');
assertIncludes(placeChat, 'ابعت رسالة', 'chat button label');
assertIncludes(placeChat, '/thread', 'chat opens a thread via the API');
assert(!placeChat.includes('yn_place'), 'client never calls chat RPCs directly');
assertIncludes(placeChat, 'ownPlace', 'owner opening own place is handled');

const threadChat = read('src/components/ThreadChat.tsx');
assertIncludes(threadChat, 'setInterval', 'thread polls for new messages');
assertIncludes(threadChat, 'thread/messages', 'thread sends via the API');

// API: session-gated, delegates to the participation-checked RPCs.
const open = read('src/app/api/places/[id]/thread/route.ts');
assertIncludes(open, 'yn_place_thread_open', 'open RPC wired');
assertIncludes(open, 'yn_place_thread_messages', 'read RPC wired');
assertIncludes(open, 'liveSession', 'thread API requires a verified session');

const send = read('src/app/api/places/[id]/thread/messages/route.ts');
assertIncludes(send, 'yn_place_message_send', 'send RPC wired');
assertIncludes(send, 'liveSession', 'send API requires a verified session');

const ownerThreadsApi = read('src/app/api/owner/threads/route.ts');
assertIncludes(ownerThreadsApi, 'yn_owner_threads', 'owner inbox RPC wired');

const lib = read('src/lib/server/place-chat.ts');
assertIncludes(lib, 'sender_role', 'message payload validated with zod');

// Owner inbox mounted in the workspace (live mode only).
const workspace = read('src/components/OwnerWorkspace.tsx');
assertIncludes(workspace, 'OwnerThreads', 'owner inbox mounted in workspace');
const inbox = read('src/components/OwnerThreads.tsx');
assertIncludes(inbox, 'رسائل الزوار', 'inbox heading present');
assertIncludes(inbox, 'unread_count', 'unread badge uses RPC count');

console.log('place-chat ok');
