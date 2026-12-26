'use strict';
// Fixture-only status reconciliation. Principal and executor must be derived
// from independently verified authentication, never a browser assertion.
// Candidate 008 permits direct marker insertion; even a present marker does
// not prove any rows were imported. A marker is not a receipt for file
// contents; an absent marker cannot
// distinguish rollback from an in-flight transaction or replica lag.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
async function csvBatchStatus({principal,batchId,execute}){
 if(!principal||!uuid.test(principal.userId||'')||principal.aal!=='aal2'||principal.canImport!==true||principal.mustChange!==false)
  return {status:403,error:'NOT_AUTHORIZED'};
 if(!uuid.test(batchId||'')||typeof execute!=='function')return {status:400,error:'INVALID_REQUEST'};
 try{
  const result=await execute({batchId});
  if(result==='committed')return {status:200,result:'COMMITTED_MARKER'};
  if(result==='unresolved')return {status:200,result:'UNRESOLVED'};
  return {status:503,error:'STATUS_UNAVAILABLE'};
 }catch(error){return error&&error.code==='42501'?{status:403,error:'NOT_AUTHORIZED'}:{status:503,error:'STATUS_UNAVAILABLE'}}
}
module.exports={csvBatchStatus};
