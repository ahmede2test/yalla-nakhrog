'use strict';
// RequestCookies collapses duplicate names. Inspect the raw header first so
// duplicate auth cookies cannot silently select a different session.
function uniqueAccountCookies(header, prefix) {
 const names = new Set();
 if (!header) return true;
 for (const part of header.split(';')) {
  const equals = part.indexOf('=');
  if (equals < 0) continue;
  const name = part.slice(0, equals).trim();
  // @supabase/ssr also writes PKCE flow cookies named
  // '<prefix>-flow-<hash>-code-verifier' (e.g. during signUp); those are
  // account cookies too and duplicates of them must be rejected as well.
  if (name !== prefix && !name.startsWith(prefix + '.') && !(name.startsWith(prefix + '-') && name.includes('-code-verifier'))) continue;
  if (names.has(name)) return false;
  names.add(name);
 }
 return true;
}
module.exports={uniqueAccountCookies};
