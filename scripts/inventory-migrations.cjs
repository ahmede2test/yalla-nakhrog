'use strict';
// Read-only inventory. It does not generate a migration list or approve SQL for production.
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'..','supabase','migrations');
const files=fs.readdirSync(dir).filter(f=>/^\d+_.+\.sql$/.test(f)).sort();
const records=files.map(file=>{
 const sql=fs.readFileSync(path.join(dir,file),'utf8');
 const signals=[];
 if(/\byn_test\b/i.test(sql))signals.push('test-registry-or-cleanup');
 if(/(^|[_ -])(test|demo|prototype|preview)([_ .-]|$)/i.test(file)||/test project only|test-only|do not apply to production/i.test(sql))signals.push('test-or-preview');
 if(/\bsecurity\s+definer\b/i.test(sql))signals.push('security-definer');
 if(/\bcreate\s+policy\b/i.test(sql))signals.push('rls-policy');
 if(/\bgrant\b/i.test(sql))signals.push('grants');
 if(/\b(delete\s+from|truncate|drop\s+(table|schema))\b/i.test(sql))signals.push('destructive-sql-review');
 return {file,disposition:'manual-review-not-approved',signals};
});
if(require.main===module)process.stdout.write(JSON.stringify({production_ready:false,warning:'Heuristic inventory only; no migration has been approved for production.',migrations:records},null,2)+'\n');
module.exports={records};
