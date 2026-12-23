const assert=require('node:assert/strict'),{ownerNotice}=require('../src/lib/server/templates/owner-notices.cjs');
assert.match(ownerNotice('approved',{placeName:'مكان تجريبي'}).text,/لا تعني نشر/);
assert.match(ownerNotice('rejected',{placeName:'مكان',reason:'عنوان ناقص'}).text,/عنوان ناقص/);
assert.match(ownerNotice('changes',{placeName:'مكان',reason:'راجع المواعيد'}).text,/راجع المواعيد/);
assert.throws(()=>ownerNotice('rejected',{placeName:'مكان'}),/REASON_REQUIRED/);assert.throws(()=>ownerNotice('other',{placeName:'مكان'}),/INVALID_NOTICE/);
const result=ownerNotice('changes',{placeName:'مكان\nمزيف',reason:'سطر\nثان'});assert(!result.text.includes('مكان\nمزيف'));assert(!result.text.includes('سطر\nثان'));
console.log('Owner notice templates: required reasons, plain text and no automatic publication passed; no messages sent');
