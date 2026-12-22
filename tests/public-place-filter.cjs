// Isolated data-filter tests. These fixtures are not live database records.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),Module=require('node:module');
const src=fs.readFileSync('src/lib/public-place-filter.ts','utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const moduleUnderTest=new Module('public-place-filter');moduleUnderTest._compile(js,'public-place-filter.js');
const {filterPublicPlaces}=moduleUnderTest.exports;
const places=[{id:'a',name:'أكلة بيت',category:'restaurant',address:'شارع النيل',description:'شرقي'},{id:'b',name:'ركن القهوة',category:'cafe',address:'شارع المحطة',description:'مشروبات'},{id:'c',name:'ألعاب',category:'entertainment',address:'وسط البلد',description:'ترفيه'}];
const ids=(q,c,a)=>filterPublicPlaces(places,q,c,a).map(p=>p.id);
assert.deepEqual(ids('','الكل'),['a','b','c']);
assert.deepEqual(ids('اكله','مطاعم'),['a']);
assert.deepEqual(ids('','مطاعم وكافيهات'),['a','b']);
assert.deepEqual(ids('','كافيهات','المحطه'),['b']);
assert.deepEqual(ids('','عروض'),[]);
assert.deepEqual(ids('غير موجود','الكل'),[]);
console.log('Public place search and categories passed (synthetic fixtures).');
