'use strict';
// Plain-text drafts only. Delivery, addresses, links and SMTP are deliberately absent.
function clean(value,max){return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):''}
function ownerNotice(type,{placeName,reason}={}){
 const name=clean(placeName,120),note=clean(reason,500);
 if(!name)throw Error('PLACE_NAME_REQUIRED');
 if((type==='rejected'||type==='changes')&&!note)throw Error('REASON_REQUIRED');
 switch(type){
  case 'approved':return {subject:'تحديث طلب مكانك على يلا نخرج',text:`أهلًا بيك،\nتمت الموافقة على طلب «${name}». الموافقة وحدها لا تعني نشر المكان؛ سنخبرك عند اكتمال خطوات النشر.\nفريق يلا نخرج`};
  case 'rejected':return {subject:'تحديث بخصوص طلب مكانك',text:`أهلًا بيك،\nلم نتمكن من قبول طلب «${name}» بالشكل الحالي.\nالسبب: ${note}\nيمكنك مراجعة البيانات وإرسالها مجددًا بعد إتاحة الخدمة.\nفريق يلا نخرج`};
  case 'changes':return {subject:'تعديل مطلوب لطلب مكانك',text:`أهلًا بيك،\nطلب «${name}» يحتاج تعديلًا قبل استكمال المراجعة.\nالملاحظة: ${note}\nفريق يلا نخرج`};
  default:throw Error('INVALID_NOTICE');
 }
}
module.exports={ownerNotice};
