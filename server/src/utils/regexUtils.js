/**
 * utils/regexUtils.js
 *
 * Escapes RegExp special characters from user-supplied search/filter strings
 * so queries like "C++" or "(12V)" never throw SyntaxError (HTTP 500) or cause ReDoS.
 */

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

