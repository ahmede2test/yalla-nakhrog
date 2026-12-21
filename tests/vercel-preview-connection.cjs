// One-shot, non-secret connectivity check for the protected branch preview.
// This is invoked explicitly for a diagnostic deployment, not on normal builds.
const { Client } = require('pg');
(async () => {
  let client;
  try {
    if (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_GIT_COMMIT_REF !== 'arena/c693a3f3-yalla-nakhrog') throw new Error('wrong environment');
    const url = new URL(process.env.DATABASE_URL);
    if (url.hostname !== 'aws-1-eu-west-1.pooler.supabase.com' || url.username !== 'yn_account_staging.lipmffahpirctbfbnyof') throw new Error('wrong target');
    for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key);
    client = new Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 10000 });
    await client.connect();
    const result = await client.query('select current_user as role');
    if (result.rows[0].role !== 'yn_account_staging') throw new Error('wrong role');
    console.log('ACCOUNT_DB_CHECK_OK');
  } catch (err) {
    const code = typeof err.code === 'string' && /^[A-Z0-9_]{1,16}$/.test(err.code) ? err.code : 'unknown';
    console.log('ACCOUNT_DB_CHECK_FAILED', code);
    process.exitCode = 1;
  } finally {
    if (client) await client.end().catch(() => {});
  }
})();
