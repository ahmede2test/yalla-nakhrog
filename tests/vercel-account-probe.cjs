// Run only inside the protected preview build, with a local Next server. No real
// account is created and credentials, tokens and response bodies are not logged.
const {spawn} = require('node:child_process');
const {randomUUID} = require('node:crypto');
const origin = 'https://yalla-nakhrog-git-arena-c693a3f3-y-fff541-ahmede2tests-projects.vercel.app';
if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'arena/c693a3f3-yalla-nakhrog') throw new Error('Wrong environment');
const port = 32174;
const server = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
 env: {...process.env, STAGING_AUTH_ENABLED:'true', STAGING_AUTH_ORIGIN:origin, ACCOUNT_SIGNUP_ENABLED:'false'},
 stdio: 'ignore'
});
const base = `http://127.0.0.1:${port}`;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function main(){
 try {
  let ready=false;
  for(let n=0;n<60;n++){
   if(server.exitCode!==null) throw Error('server-exited');
   try{const r=await fetch(base+'/api/staging/session',{signal:AbortSignal.timeout(1000)}); if(r.ok){const body=await r.json();if(body.authenticated!==false) throw Error('unexpected session');ready=true;break}}catch(e){if(e.message==='unexpected session')throw e}
   await wait(250);
  }
  if(!ready)throw Error('server-not-ready');
  const wrongOrigin=await fetch(base+'/api/staging/session',{method:'POST',headers:{origin:'https://other.example','content-type':'application/json'},body:'{}'});
  if(wrongOrigin.status!==403)throw Error(`origin-${wrongOrigin.status}`);
  const signup=await fetch(base+'/api/account/register',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{}'});
  if(signup.status!==503)throw Error(`signup-${signup.status}`);
  const attempt=await fetch(base+'/api/staging/session',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email:`${randomUUID()}@example.invalid`,password:'invalid-login-for-check'})});
  if(attempt.status!==401)throw Error(`signin-${attempt.status}`);
  if(attempt.headers.has('set-cookie'))throw Error('unexpected-cookie');
  console.log('ACCOUNT_REAL_AUTH_NEGATIVE_CHECK_OK');
 }catch(e){console.log('ACCOUNT_REAL_AUTH_NEGATIVE_CHECK_FAILED',/^[a-z0-9-]+$/.test(e.message)?e.message:'unknown');process.exitCode=1}
 finally{server.kill('SIGTERM')}
}
main();
