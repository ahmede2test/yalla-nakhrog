// Only use the bundled Supabase CA for an exact pooler hostname, never a suffix match.
function isSupabasePoolerHost(hostname) {
  return /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(hostname);
}
module.exports = {isSupabasePoolerHost};
