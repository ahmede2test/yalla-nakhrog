// One-off protected preview build only. Never log addresses, URLs, keys, or provider responses.
// A successful request does not prove delivery or confirmation.
const {createClient}=require('@supabase/supabase-js');
async function main(){
 if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='arena/c693a3f3-yalla-nakhrog'||process.env.ACCOUNT_SIGNUP_ENABLED==='true')throw Error('wrong-environment');
 const email=process.env.ACCOUNT_CONFIRM_TEST_EMAIL;
 const origin=process.env.STAGING_AUTH_ORIGIN;
 if(!email||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||origin!=='https://yalla-nakhrog-git-arena-c693a3f3-y-fff541-ahmede2tests-projects.vercel.app'||!process.env.SUPABASE_URL||!process.env.SUPABASE_PUBLISHABLE_KEY)throw Error('missing-config');
 const client=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(url,init)=>fetch(url,{...init,signal:AbortSignal.timeout(10000)})}});
 const {error}=await client.auth.resend({type:'signup',email,options:{emailRedirectTo:`${origin}/account`}});
 if(error)throw Error('provider-rejected');
 console.log('CONFIRMATION_REQUEST_ACCEPTED_NOT_DELIVERY');
}
main().catch(error=>{console.error('CONFIRMATION_REQUEST_FAILED', ['wrong-environment','missing-config','provider-rejected'].includes(error.message)?error.message:'unknown');process.exitCode=1});
