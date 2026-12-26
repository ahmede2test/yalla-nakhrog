const assert=require('node:assert/strict');const {parseCsv,MAX_BYTES,MAX_ROWS}=require('../src/lib/server/csv-import.cjs');
const data=s=>Buffer.from(s,'utf8');const head='name,category,address,description\n';
assert.deepEqual(parseCsv(data('\ufeff'+head+'"مكان، واحد",cafe,"شارع ١","سطر أول\nسطر ثاني"\r\n')), [{name:'مكان، واحد',category:'cafe',address:'شارع ١',description:'سطر أول\nسطر ثاني'}]);
assert.equal(parseCsv(data(head+'"a ""quote""",restaurant,street,about')).at(0).name,'a "quote"');
for(const s of ['', 'name,category\nx,cafe','name,category,address,description\n"oops,cafe,,',head+'x,other,,',head+'=HYPERLINK,cafe,,',head+'x,cafe,  +SUM,',head+'x,cafe,,\0'])assert.throws(()=>parseCsv(data(s)));
assert.throws(()=>parseCsv(Buffer.from([0xff])),/INVALID_UTF8/);assert.throws(()=>parseCsv(Buffer.alloc(MAX_BYTES+1)),/FILE_SIZE/);
assert.throws(()=>parseCsv(data(head+Array(MAX_ROWS+1).fill('x,cafe,,').join('\n'))),/ROW_COUNT/);
console.log('CSV validation: UTF-8, quotes, multiline, size, row caps, categories and spreadsheet formulas passed; no import performed');
