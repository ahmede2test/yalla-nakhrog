'use strict';
const assert=require('node:assert/strict');
const {cleanPlaceFields}=require('../src/lib/server/place-fields.cjs');
const valid={name:'  مكان   تجريبي ',category:'cafe',address:' شبين ',phone:'+20 (١٠) 123-456',hours:'كل يوم\r\nمساء',description:' وصف '};
assert.deepEqual(cleanPlaceFields(valid),{name:'مكان تجريبي',category:'cafe',address:'شبين',phone:'+20 (١٠) 123-456',hours:'كل يوم\nمساء',description:'وصف'});
for(const patch of [{name:''},{name:'مكان\nآخر'},{category:'other'},{phone:'1'.repeat(31)},{phone:'abc'},{address:'x'.repeat(501)},{hours:'x'.repeat(501)},{address:'bad\u202e'},{description:'x'.repeat(1001)},{owner_id:'injected'}])assert.equal(cleanPlaceFields({...valid,...patch}),null);
for(const value of [null,[],{},'bad'])assert.equal(cleanPlaceFields(value),null);
assert.equal(cleanPlaceFields({...valid,phone:''}).phone,'');
console.log('Six-field owner input validation passed locally.');
