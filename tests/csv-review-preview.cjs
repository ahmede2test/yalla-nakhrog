'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{previewCsv,HEADERS,MAX_BYTES,MAX_ROWS}=require('../src/lib/server/csv-review-preview.cjs');
const template=fs.readFileSync('public/templates/places-import.csv');assert.equal(template.toString('utf8'),HEADERS.join(',')+'\n');assert.deepEqual(previewCsv(template),[]);
const buf=s=>Buffer.from(s,'utf8'),head='name,category,address,phone,hours,description\n';
const valid='"  مقهى   النيل  ",cafe,"شارع، واحد",+201234567890,"يوميًا","وصف\nبسطرين"\n';
const good=previewCsv(new Uint8Array(buf('\ufeff'+head+valid)));assert.throws(()=>previewCsv('not bytes'),/FILE_SIZE/);assert.equal(good.length,1);assert.deepEqual(good[0],{line:2,errors:[],value:{name:'مقهى النيل',category:'cafe',address:'شارع، واحد',phone:'+201234567890',hours:'يوميًا',description:'وصف\nبسطرين'}});
const rows=previewCsv(buf(head+valid+'"سطر\nثاني",other,=1,abc,,\n'));assert.equal(rows[1].line,4);assert.deepEqual(rows[1].errors,['NAME','CATEGORY','ADDRESS','PHONE']);assert(!('value' in rows[1]));
assert.equal(previewCsv(buf(head+'صالح,cafe,, '+ '1'.repeat(30)+',,\n'))[0].errors.length,0);
assert(previewCsv(buf(head+'صالح,cafe,,'+'1'.repeat(31)+',,\n'))[0].errors.includes('PHONE'));
for(const [line,field] of [['ا'.repeat(81)+',cafe,,,,','NAME'],['صالح,cafe,,,,'+'و'.repeat(1001),'DESCRIPTION'],['صالح,cafe,عنوان,,"=cmd",','HOURS'],['صالح,cafe,,"+1=2",,','PHONE']])assert(previewCsv(buf(head+line))[0].errors.includes(field));
for(const data of ['',head+'"unclosed,cafe,,,,','name,category,address\nx,cafe,foo',head+'x,cafe,,,,\u0000'])assert.throws(()=>previewCsv(buf(data)));
// A malformed data row is reported at its own line, not as a whole-file failure.
const mixed=previewCsv(buf(head+'صالح,cafe,,,,\nاسم,cafe,,,,,extra\n,,,,,\nآخر,cafe,,,,\n'));
assert.equal(mixed.length,4);assert.deepEqual(mixed[1],{line:3,errors:['COLUMN_COUNT']});assert.deepEqual(mixed[2],{line:4,errors:['NAME','CATEGORY']});assert.equal(mixed[3].line,5);
assert.deepEqual(previewCsv(buf(head+'\n\r\n')) ,[]);
assert.deepEqual(previewCsv(buf(head+'""\n')),[{line:2,errors:['COLUMN_COUNT']}]);
assert.throws(()=>previewCsv(buf(head+Array(66).fill('x').join(','))),/COLUMN_LIMIT/);
assert.throws(()=>previewCsv(buf('name,category,address,phone,hours,description,extra\n')),/HEADERS/);
// Same name and description cleanup as the owner workflow, before CSV-only formula checks.
const {cleanDraftName,cleanDraftDescription}=require('../src/lib/draft-text.cjs');
for(const name of ['  مقهى   القمر  ','أ'.repeat(80),'اسم\u202e','اسم\nثان','!!!','😀a',' Café ']){
 const csv='"'+name.replaceAll('"','""')+'",cafe,,,,\n';const r=previewCsv(buf(head+csv))[0],clean=cleanDraftName(name);
 assert.equal(r.errors.includes('NAME'),clean===null);if(clean!==null)assert.equal(r.value.name,clean);
}
for(const desc of ['  وصف\r\nسطر  ','و'.repeat(1001),'نص\u202e','😀'.repeat(500)]){
 const csv='اسم,cafe,,,,"'+desc+'"\n';const r=previewCsv(buf(head+csv))[0],clean=cleanDraftDescription(desc);
 assert.equal(r.errors.includes('DESCRIPTION'),clean===null);if(clean!==null)assert.equal(r.value.description,clean);
}
assert.throws(()=>previewCsv(Buffer.from([0xff])),/INVALID_UTF8/);assert.throws(()=>previewCsv(Buffer.alloc(MAX_BYTES+1)),/FILE_SIZE/);assert.throws(()=>previewCsv(buf(head+Array(MAX_ROWS+1).fill('x,cafe,,,,').join('\n'))),/ROW_COUNT/);
console.log('Offline CSV review preview: six fields, line errors, limits, CSV quoting and formula checks passed; no persistence.');
