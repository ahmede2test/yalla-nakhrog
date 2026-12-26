'use strict';
// Common fixtures only, used by disposable local SQL tests. These checks do
// not establish equivalence for every Unicode character or database locale.
const assert=require('node:assert/strict');
const {previewCsv}=require('../src/lib/server/csv-review-preview.cjs');
const header='name,category,address,phone,hours,description\n';
const base={name:'مقهى تجريبي',category:'cafe',address:'عنوان',phone:'+٢٠١٢٣',hours:'يوميًا',description:'وصف'};
const fields=['name','category','address','phone','hours','description'];
function preview(row){
 const quoted=fields.map(k=>'"'+String(row[k]).replaceAll('"','""')+'"').join(',');
 return previewCsv(Buffer.from(header+quoted+'\n'))[0];
}
async function exerciseCsvSqlGuard(validate){
 const valid=[
  base,{...base,name:'  مقهى\u00a0    النيل  '},{...base,name:'م'+'😀'.repeat(39)},
  {...base,description:'😀'.repeat(500)},{...base,address:'😀'.repeat(250)},
  {...base,description:'أول\r\nثان'},{...base,hours:'صباح\tمساء'},
  {...base,phone:'+۲۰۱۲۳۴۵۶۷۸۹'}, {...base,name:'Café 42'}
 ];
 for(const original of valid){const p=preview(original);assert.deepEqual(p.errors,[]);await assert.doesNotReject(validate(p.value));}
 const invalid=[
  [{name:'م'+'😀'.repeat(40)},'NAME'],[{name:'مكان\u202e'},'NAME'],[{name:'مكان\u2028آخر'},'NAME'],
  [{name:'!!!'},'NAME'],[{name:'=1'},'NAME'],[{description:'😀'.repeat(501)},'DESCRIPTION'],
  [{description:'وصف\u0001'},'DESCRIPTION'],[{hours:'\u00a0=1'},'HOURS'],
  [{address:'😀'.repeat(250)+'ع'},'ADDRESS'],[{phone:'1'.repeat(31)},'PHONE'],[{phone:'+1=2'},'PHONE']
 ];
 for(const [patch,field] of invalid){const input={...base,...patch},p=preview(input);assert(p.errors.includes(field),`preview expected ${field}`);await assert.rejects(validate(input),e=>e.code==='22023');}
 // Values produced by the preview are NFC and have normalized whitespace;
 // bypassing those transformations directly in the RPC must fail closed.
 for(const patch of [{name:'  مقهى  '},{name:'مقهى\u00a0آخر'},{name:'Cafe\u0301'},{description:'أول\r\nثان'},{address:'\u00a0عنوان'},{phone:' 123'}])
  await assert.rejects(validate({...base,...patch}),e=>e.code==='22023');
}
module.exports={exerciseCsvSqlGuard};
