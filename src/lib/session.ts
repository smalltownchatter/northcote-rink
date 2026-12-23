import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_DAYS = 30;
const MIN_PASSWORD_LENGTH = 12;

const digest = (text: string) => createHash('sha256').update(text).digest();

/** Sign-in stays off until a long enough password is set. */
export function usablePassword(password: string | undefined): string | null {
  return password && password.length >= MIN_PASSWORD_LENGTH ? password : null;
}

export function passwordMatches(attempt: string, password: string): boolean {
  return timingSafeEqual(digest(attempt), digest(password));
}

// Signing with the password means that changing it signs everyone out.
const sign = (expires: string, password: string) =>
  createHmac('sha256', digest(`northcote-session:${password}`)).update(expires).digest('hex');

export function createToken(password: string, now = Date.now()): string {
  const expires = String(now + SESSION_DAYS * 24 * 60 * 60 * 1000);
  return `${expires}.${sign(expires, password)}`;
}

export function tokenIsValid(token: string | undefined, password: string, now = Date.now()): boolean {
  const [expires, signature] = (token ?? '').split('.');
  if (!expires || !signature || !/^\d+$/.test(expires) || Number(expires) < now) return false;
  return timingSafeEqual(digest(signature), digest(sign(expires, password)));
}
