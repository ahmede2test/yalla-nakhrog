'use strict';
// Shared validation for NEW passwords only, not existing sign-ins. A byte cap
// avoids provider-dependent handling of passwords longer than bcrypt's input.
// This is not evidence of the live provider's hashing or security settings.
function validNewPassword(value){
 if(typeof value!=='string'||value.length>72||[...value].length<12)return false;
 // Reject unpaired UTF-16 surrogates rather than silently replacing them in UTF-8.
 for(let i=0;i<value.length;i++){
  const n=value.charCodeAt(i);
  if(n>=0xd800&&n<=0xdbff){const next=value.charCodeAt(++i);if(!(next>=0xdc00&&next<=0xdfff))return false}
  else if(n>=0xdc00&&n<=0xdfff)return false;
 }
 return new TextEncoder().encode(value).length<=72;
}
module.exports={validNewPassword};
