'use strict';
// EXPERIMENT ONLY: not an HTTP endpoint or authorization implementation.
// `principal` MUST come from server-side verified Auth, never the request body;
// `execute` MUST use the same verified user's token against independently
// reviewed database authorization. No production caller exists.
const {previewCsv}=require('../../src/lib/server/csv-review-preview.cjs');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function importCsvForReview({principal,batchId,bytes,execute}){
 if(!principal || !uuid.test(principal.userId||'') || principal.aal!=='aal2' || principal.canImport!==true || principal.mustChange!==false)
  return {status:403,error:'NOT_AUTHORIZED'};
 if(!uuid.test(batchId||'') || typeof execute!=='function')return {status:400,error:'INVALID_REQUEST'};
 let rows;try{rows=previewCsv(bytes)}catch{return {status:400,error:'INVALID_FILE'}}
 if(!rows.length)return {status:400,error:'EMPTY_FILE'};
 const errors=rows.filter(row=>row.errors.length).map(({line,errors})=>({line,errors}));
 // Atomic policy: no rows are written while any row is invalid.
 if(errors.length)return {status:422,error:'INVALID_ROWS',errors};
 try{
  // Values are normalized by previewCsv; no raw file or auth token is returned.
  // The database must independently enforce authentication and row validation.
  const result=await execute({batchId,rows:rows.map(row=>row.value)});
  if(!Number.isInteger(result)||result!==rows.length)return {status:503,error:'IMPORT_UNCONFIRMED'};
  return {status:201,imported:result};
 }catch(error){
  if(error && error.code==='42501')return {status:403,error:'NOT_AUTHORIZED'};
  if(error && error.code==='23505')return {status:409,error:'BATCH_ALREADY_USED'};
  return {status:503,error:'IMPORT_FAILED'};
 }
}
module.exports={importCsvForReview};
