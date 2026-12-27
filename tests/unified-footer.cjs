const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = (f) => fs.readFileSync(f, 'utf8');

const footer = read('src/components/SiteFooter.tsx');
const home = read('src/components/Home.tsx');
const layout = read('src/app/layout.tsx');
const css = read('src/app/globals.css');

// Exactly one footer site-wide: the unified component in the root layout.
assert.match(footer, /<footer className="site-footer">/, 'unified footer component');
assert.match(layout, /<SiteFooter\/>/, 'layout renders the unified footer once');
assert.doesNotMatch(home, /<footer/, 'home no longer renders its own duplicate footer');
assert.doesNotMatch(home, /footer-main/, 'home duplicate footer markup gone');

// Reference-style band (brand + pitch + app badges) over تصفح + يلا نخرج + slogan.
assert.match(footer, /خروجات أحلى/, 'footer slogan line 1');
assert.match(footer, /مستنياك\./, 'footer slogan line 2');
assert.match(footer, /معمول بحب في شبين الكوم/, 'footer bottom sign-off');
assert.match(footer, /© 2026 يلا نخرج\. كل الحقوق محفوظة\./, 'footer copyright');
for (const label of ['تصفح', 'يلا نخرج', 'عن المنصة', 'دليل الاستخدام', 'الخصوصية', 'الشروط', 'اتصل بنا', 'ضيف مكانك', 'استكشف الأماكن', 'التصنيفات']) {
  assert.match(footer, new RegExp(label), 'footer label: ' + label);
}

// Every footer link is a real route.
for (const href of ['/', '/explore', '/catalog', '/about', '/guide', '/privacy', '/terms', '/contact', '/add-place']) {
  assert.ok(footer.includes(`href="${href}"`), 'footer links to ' + href);
}
assert.doesNotMatch(footer, /href="#/, 'no dead anchor links in footer');

// Wine-identity band styling + account-page hide rule retained.
assert.match(css, /\.site-footer\{background:linear-gradient\(180deg,#7e2b30 0%,#5b2125 48%,#37171a 100%\)/, 'footer wine identity gradient');
assert.match(css, /\.site-footer-slogan\{/, 'footer slogan styling');
assert.match(css, /body:has\(\.account-page-split\) \.site-footer\{display:none\}/, 'footer hidden on immersive account pages');

console.log('unified footer guard checks passed');
