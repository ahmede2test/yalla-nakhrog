'use strict';
// Orchestration only: fake Docker and Supabase CLI. No database is read or restored.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'yn-backup-fixture-'));
try {
 const bin=path.join(tmp,'bin'),dest=path.join(tmp,'output');fs.mkdirSync(bin);fs.mkdirSync(dest);
 fs.writeFileSync(path.join(bin,'docker'),'#!/bin/sh\nexit 0\n',{mode:0o755});
 fs.writeFileSync(path.join(bin,'supabase'),`#!/bin/sh
printf '%s\\n' called >> "$TEST_CALLS"
case "$*" in *--data-only*) if [ "\${TEST_FAIL:-}" = 1 ]; then exit 1; fi;; esac
while [ "$#" -gt 0 ]; do if [ "$1" = -f ]; then shift; printf '%s\\n' fixture > "$1"; break; fi; shift; done
`,{mode:0o755});
 const env={...process.env,PATH:bin+':'+process.env.PATH,SUPABASE_DB_URL:'postgresql://fixture-user:fixture-secret@invalid/fixture',TEST_CALLS:path.join(tmp,'calls')};
 const script=path.resolve('scripts/manual-supabase-backup.sh');
 let result=spawnSync('bash',[script,dest],{env,encoding:'utf8'});assert.equal(result.status,0,result.stderr);assert(!result.stdout.includes('fixture-secret'));assert.equal(fs.readFileSync(env.TEST_CALLS,'utf8').trim().split('\n').length,3);
 let dirs=fs.readdirSync(dest);assert.equal(dirs.length,1);const first=path.join(dest,dirs[0]);assert.equal(fs.statSync(first).mode&0o777,0o700);for(const f of ['roles.sql','schema.sql','data.sql','STATUS.txt'])assert(fs.existsSync(path.join(first,f)));assert.match(fs.readFileSync(path.join(first,'STATUS.txt'),'utf8'),/not validated by a restore/);
 result=spawnSync('bash',[script,dest],{env:{...env,TEST_FAIL:'1'},encoding:'utf8'});assert.notEqual(result.status,0);dirs=fs.readdirSync(dest);assert.equal(dirs.length,2);const failed=dirs.map(d=>path.join(dest,d)).find(d=>d!==first);assert.match(fs.readFileSync(path.join(failed,'STATUS.txt'),'utf8'),/INCOMPLETE/);
 result=spawnSync('bash',[script,process.cwd()],{env,encoding:'utf8'});assert.notEqual(result.status,0);assert.match(result.stderr,/outside the repository/);
 console.log('Manual backup orchestration: mocked CLI, private directory, failure marker and repo guard passed. No real export or restore.');
} finally {fs.rmSync(tmp,{recursive:true,force:true})}
