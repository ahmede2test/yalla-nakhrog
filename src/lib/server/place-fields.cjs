'use strict';
// Six-field owner input contract. Database validation remains independently
// necessary, and these functions do not establish identity or authorization.
const {cleanDraftName,cleanDraftDescription}=require('../draft-text.cjs');
const forbidden=/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
const phonePattern=/^\+?[0-9\u0660-\u0669\u06f0-\u06f9 ()-]+$/u;
function cleanPlaceFields(value){
 if(!value || typeof value!=='object'||Array.isArray(value))return null;
 const keys=['name','category','address','phone','hours','description'];
 if(Object.keys(value).some(k=>!keys.includes(k))||keys.some(k=>typeof value[k]!=='string'))return null;
 const name=cleanDraftName(value.name),description=cleanDraftDescription(value.description);
 const clean=s=>s.replace(/\r\n?/g,'\n').normalize('NFC').trim();
 const address=clean(value.address),phone=value.phone.normalize('NFC').trim(),hours=clean(value.hours);
 if(name===null||description===null||!['restaurant','cafe','entertainment'].includes(value.category)||
  forbidden.test(value.address)||address.length>500||forbidden.test(value.hours)||hours.length>500||phone.length>30||(phone&&!phonePattern.test(phone)))return null;
 return {name,category:value.category,address,phone,hours,description};
}
module.exports={cleanPlaceFields};
