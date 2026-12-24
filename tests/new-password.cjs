'use strict';
const assert=require('node:assert/strict');
const {validNewPassword}=require('../src/lib/new-password.cjs');
for(const v of ['abcdefghijk','a'.repeat(73),'ك'.repeat(37),'😀'.repeat(19),'ab\ud800abcdefghij','ab\udc00abcdefghij',null,1])assert.equal(validNewPassword(v),false);
for(const v of ['a'.repeat(12),'a'.repeat(72),'ك'.repeat(36),'😀'.repeat(18),' abcdefghijk'])assert.equal(validNewPassword(v),true);
assert.equal(validNewPassword('😀'.repeat(6)),false); // Twelve UTF-16 units are only six characters.
console.log('New password validation: code points, UTF-8 byte cap and malformed UTF-16 passed.');
