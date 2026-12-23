'use strict';
const assert=require('node:assert/strict'),{importCsvForReview}=require('../experiments/production-candidate/csv-import-orchestration.cjs');
(async()=>{
 const principal={userId:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',aal:'aal2',canImport:true,mustChange:false};
 const batchId='10000000-0000-4000-8000-000000000001';
 const header='name,category,address,phone,hours,description\n';
 const bytes=Buffer.from(header+'مقهى النيل,cafe,شارع,+٢٠١٢٣,يوميًا,وصف\n');let calls=0,received;
 const execute=async payload=>{calls++;received=payload;return payload.rows.length};
 const request={principal,batchId,bytes,execute};
 for(const p of [null,{...principal,aal:'aal1'},{...principal,mustChange:true},{...principal,canImport:false},{...principal,userId:'bad'}]){
  const result=await importCsvForReview({...request,principal:p});assert.equal(result.status,403);
 }
 assert.equal(calls,0);
 assert.equal((await importCsvForReview({...request,batchId:'bad'})).status,400);
 assert.equal((await importCsvForReview({...request,bytes:Buffer.from([0xff])})).error,'INVALID_FILE');
 assert.equal((await importCsvForReview({...request,bytes:Buffer.from(header)})).error,'EMPTY_FILE');
 const invalid=await importCsvForReview({...request,bytes:Buffer.from(header+'مقهى,cafe,,,,\n,invalid,,,,\n')});
 assert.equal(invalid.status,422);assert.equal(invalid.errors[0].line,3);assert.equal(calls,0);
 assert.deepEqual(await importCsvForReview(request),{status:201,imported:1});assert.equal(calls,1);
 assert.equal(received.batchId,batchId);assert.equal(received.rows[0].name,'مقهى النيل');assert.equal(received.rows[0].phone,'+٢٠١٢٣');
 assert.equal((await importCsvForReview({...request,execute:async()=>{const error=new Error('private database message');error.code='23505';throw error}})).error,'BATCH_ALREADY_USED');
 assert.equal((await importCsvForReview({...request,execute:async()=>{const error=new Error('provider private detail');error.code='42501';throw error}})).status,403);
 const unknown=await importCsvForReview({...request,execute:async()=>{throw new Error('sensitive fixture')}});assert.deepEqual(unknown,{status:503,error:'IMPORT_FAILED'});
 assert.equal((await importCsvForReview({...request,execute:async()=>0})).error,'IMPORT_UNCONFIRMED');
 console.log('Offline CSV orchestration: simulated authorization, whole-file validation, sanitized errors, atomic executor contract; no HTTP or database integration.');
})().catch(e=>{console.error(e);process.exitCode=1});
