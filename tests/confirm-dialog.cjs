const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const dialog = read('src/components/ConfirmDialog.tsx');
assert.ok(dialog.includes('className="modal-backdrop"'), 'uses the branded modal shell');
assert.ok(dialog.includes('yn-confirm-ok'), 'has a confirm action');
assert.ok(dialog.includes('Escape'), 'closes on Escape');
assert.ok(dialog.includes('useRef') && dialog.includes('focus()'), 'focuses the confirm action');

const surfaces = [
  'src/components/OwnerWorkspace.tsx',
  'src/components/OwnerImages.tsx',
  'src/components/OwnerPlaceFiles.tsx',
  'src/components/OwnerExtras.tsx',
  'src/components/ReviewTest.tsx',
  'src/components/EditorialTest.tsx',
];
for (const file of surfaces) {
  const src = read(file);
  assert.ok(!src.includes('window.confirm'), `${file} must not use the native confirm popup`);
  assert.ok(src.includes('ConfirmDialog'), `${file} uses the branded ConfirmDialog`);
}

const workspace = read('src/components/OwnerWorkspace.tsx');
assert.ok(workspace.includes('إرسال النسخة الحالية للمراجعة؟ الموافقة تنشر النسخة المرسلة.'), 'owner submit keeps its exact safety message');
assert.ok(workspace.includes('لا يمكن التراجع من هنا.'), 'owner delete keeps its destructive warning');

const css = read('src/app/globals.css');
assert.ok(css.includes('.yn-confirm-actions'), 'confirm actions are styled');
assert.ok(css.includes('.yn-confirm-ok.is-danger'), 'destructive confirm style exists');

console.log('confirm-dialog guard PASS');
