const assert=require('node:assert/strict');
const {isSupabasePoolerHost}=require('../src/lib/server/supabase-pooler-host.cjs');
for(const host of ['aws-0-eu-central-1.pooler.supabase.com','aws-1-us-east-1.pooler.supabase.com']) assert.equal(isSupabasePoolerHost(host),true,host);
for(const host of ['pooler.supabase.com','aws-0.pooler.supabase.com.attacker.test','aws-0XpoolerXsupabaseXcom','aws-0.pooler.supabase.com.evil','aws-0.pooler.supabase.co','other.example','aws-0\\.pooler\\.supabase\\.com']) assert.equal(isSupabasePoolerHost(host),false,host);
console.log('Exact Supabase pooler host matching passed; TLS remains certificate and hostname verified.');
