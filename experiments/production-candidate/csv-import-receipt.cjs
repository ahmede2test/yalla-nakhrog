'use strict';
// LOCAL EXPERIMENT only. Executor and principal must come from independently
// verified, authorized server context; this module performs no verification.
// A committed receipt confirms only this batch ID and row count, not that the
// submitted file matches what the caller remembers. Unresolved can mean an
// in-flight transaction, rollback, or a lagging read; never auto-retry.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function csvBatchReceipt({principal,batchId,execute}){
 if(!principal||!uuid.test(principal.userId||'')||principal.aal!=='aal2'||principal.canImport!==true||principal.mustChange!==false)
  return {status:403,error:'NOT_AUTHORIZED'};
 if(!uuid.test(batchId||'')||typeof execute!=='function')return {status:400,error:'INVALID_REQUEST'};
 try{
  const receipt=await execute({batchId});
  if(receipt?.state==='committed'&&Number.isInteger(receipt.imported_count)&&receipt.imported_count>=1&&receipt.imported_count<=500)
   return {status:200,result:'COMMITTED',imported:receipt.imported_count};
  if(receipt?.state==='unresolved'&&receipt.imported_count===null)return {status:200,result:'UNRESOLVED'};
  return {status:503,error:'RECEIPT_UNAVAILABLE'};
 }catch(error){return error?.code==='42501'?{status:403,error:'NOT_AUTHORIZED'}:{status:503,error:'RECEIPT_UNAVAILABLE'}}
}
module.exports={csvBatchReceipt};
