'use strict';
// The owner form, staging APIs and CSV preview share these rules. This is not
// a replacement for independent database validation or production review.
const DRAFT_NAME_MAX=80,DRAFT_DESCRIPTION_MAX=1000;
const nameForbidden=/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;
const descriptionForbidden=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
function cleanDraftName(value){
 if(typeof value!=='string'||nameForbidden.test(value))return null;
 const clean=value.normalize('NFC').trim().replace(/\s+/gu,' ');
 return clean.length>0&&clean.length<=DRAFT_NAME_MAX&&/[\p{L}\p{N}]/u.test(clean)?clean:null;
}
function cleanDraftDescription(value){
 if(typeof value!=='string'||descriptionForbidden.test(value))return null;
 const clean=value.replace(/\r\n?/g,'\n').normalize('NFC').trim();
 return clean.length<=DRAFT_DESCRIPTION_MAX?clean:null;
}
module.exports={DRAFT_NAME_MAX,DRAFT_DESCRIPTION_MAX,cleanDraftName,cleanDraftDescription};
