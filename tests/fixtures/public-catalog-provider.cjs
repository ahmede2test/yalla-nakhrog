'use strict';
// Mock provider for local HTTP integration only, never used by the app itself.
const original=global.fetch;
global.fetch=async function(input,init){
 const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
 if(!url.startsWith('https://catalog-fixture.supabase.co/'))return original(input,init);
 if(!url.includes('/rest/v1/rpc/yn_public_catalog'))return new Response('{}',{status:404,headers:{'content-type':'application/json'}});
 const body=JSON.parse(init?.body||'{}');
 if(body.p_query==='fail')return new Response('{"message":"private provider error"}',{status:500,headers:{'content-type':'application/json'}});
 const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const excluded=(body.p_id && body.p_id!==id)||(body.p_category && !['cafe','food'].includes(body.p_category))||(body.p_offset>0)||(body.p_query && !'مكان معتمد شبين'.includes(body.p_query));
 const data=excluded?[]:[{id,name:'مكان معتمد',category:'cafe',address:'شبين',description:'وصف',phone:'private',owner_id:'private'}];
 return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
};
