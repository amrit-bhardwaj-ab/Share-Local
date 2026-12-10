/**
 * utils/emailUtils.js
 *
 * Strict email syntax, disposable domain blocking, and DNS MX record validation.
 * Prevents fake or non-existent email domains from registering.
 */

import dns from 'dns/promises';
import validator from 'validator';
import { ApiError } from './ApiError.js';

const BLOCKED_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'fake.com',
  'asdf.com',
  'abc.com',
  'xyz.com',
  'mailinator.com',
  'guerrillamail.com',
  'tempmail.com',
  'yopmail.com',
  '10minutemail.com',
  'trashmail.com',
  'throwawaymail.com',
  'dispostable.com',
  'sharklasers.com',
]);

/**
 * Validates that an email is syntactically sound, not from a disposable/dummy
 * domain, and (when DNS is reachable) has valid mail exchange (MX) records.
 */
export async function assertRealEmailDomain(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();

  if (
    !validator.isEmail(email, {
      allow_utf8_local_part: false,
      require_tld: true,
      allow_ip_domain: false,
    })
  ) {
    throw ApiError.badRequest('Please enter a valid email address (e.g. name@gmail.com).');
  }

  const domain = email.split('@')[1];
  if (!domain || domain.length < 4 || !domain.includes('.')) {
    throw ApiError.badRequest('Please enter a valid email domain.');
  }

  if (BLOCKED_DOMAINS.has(domain)) {
    throw ApiError.badRequest(
      `Disposable or placeholder domain "${domain}" is not allowed. Please use a real email address.`
    );
  }

  // Verify DNS MX records with a short timeout so fake domains like user@notarealdomain123.com fail
  try {
    const mxPromise = dns.resolveMx(domain);
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('DNS_TIMEOUT')), 2500)
    );
    const records = await Promise.race([mxPromise, timeoutPromise]);

    if (!Array.isArray(records) || records.length === 0) {
      throw ApiError.badRequest(
        `The email domain "${domain}" cannot receive emails. Please check for typos.`
      );
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;

    // Definitive DNS absence errors -> reject fake domain
    if (err?.code === 'ENOTFOUND' || err?.code === 'ENODATA' || err?.code === 'ENOTIMP') {
      throw ApiError.badRequest(
        `The email domain "${domain}" does not exist or has no mail server. Please use a real email address.`
      );
    }
    // If offline / DNS timeout, do not crash legitimate local tests
  }

  return email;
}

