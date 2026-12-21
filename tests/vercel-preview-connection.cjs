// One-shot, non-secret connectivity check for the protected branch preview.
// This is invoked explicitly for a diagnostic deployment, not on normal builds.
const { Client } = require('pg');
(async () => {
  let client;
  let stage = 'environment';
  try {
    if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'arena/c693a3f3-yalla-nakhrog') throw new Error('wrong environment');
    stage = 'url';
    const url = new URL(process.env.DATABASE_URL);
    stage = 'host';
    if (url.hostname !== 'aws-1-eu-west-1.pooler.supabase.com') throw new Error('wrong host');
    stage = 'username';
    if (url.username !== 'yn_account_staging.lipmffahpirctbfbnyof') throw new Error('wrong username');
    stage = 'password-format';
    if (!/^[0-9a-f]{64}$/.test(url.password)) throw new Error('invalid password format');
    stage = 'port';
    if (url.port !== '6543' || url.pathname !== '/postgres') throw new Error('wrong endpoint');
    for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key);
    client = new Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 10000 });
    stage = 'connect';
    await client.connect();
    stage = 'query';
    const result = await client.query('select current_user as role');
    if (result.rows[0].role !== 'yn_account_staging') throw new Error('wrong role');
    console.log('ACCOUNT_DB_CHECK_OK');
  } catch (err) {
    const code = typeof err.code === 'string' && /^[A-Z0-9_]{1,16}$/.test(err.code) ? err.code : 'unknown';
    const message = String(err.message || '');
    const category = /password authentication failed/i.test(message) ? 'auth' : /tenant or user not found/i.test(message) ? 'tenant' : /circuit breaker/i.test(message) ? 'circuit' : /SASL|SCRAM/i.test(message) ? 'sasl' : /certificate|TLS|SSL/i.test(message) ? 'tls' : 'other';
    console.log('ACCOUNT_DB_CHECK_FAILED', stage, code, category);
    process.exitCode = 1;
  } finally {
    if (client) await client.end().catch(() => {});
  }
})();
