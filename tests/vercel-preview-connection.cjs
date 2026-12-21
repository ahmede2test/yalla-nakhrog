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
    client = new Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: true, ca: require('../src/lib/server/supabase-ca.json').certificate }, connectionTimeoutMillis: 10000 });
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
    const codes = ['SELF_SIGNED_CERT_IN_CHAIN','DEPTH_ZERO_SELF_SIGNED_CERT','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','CERT_HAS_EXPIRED','ERR_TLS_CERT_ALTNAME_INVALID','ECONNRESET','ETIMEDOUT'];
    const detail = codes.includes(err.code) ? err.code : /server does not support ssl connections/i.test(message) ? 'SSL_UNSUPPORTED' : /timeout/i.test(message) ? 'TIMEOUT' : /certificate/i.test(message) ? 'CERTIFICATE_OTHER' : 'OTHER';
    console.log('ACCOUNT_DB_CHECK_FAILED', stage, code, category, detail);
    process.exitCode = 1;
  } finally {
    if (client) await client.end().catch(() => {});
  }
})();
