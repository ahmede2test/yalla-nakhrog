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
  if (name !== prefix && !name.startsWith(prefix + '.')) continue;
  if (names.has(name)) return false;
  names.add(name);
 }
 return true;
}
module.exports={uniqueAccountCookies};
