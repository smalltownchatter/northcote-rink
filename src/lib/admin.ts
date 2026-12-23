import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import type { AstroGlobal } from 'astro';
import { SESSION_DAYS, createToken, passwordMatches, tokenIsValid, usablePassword } from './session.ts';

const COOKIE = 'northcote_admin';
const cookieOptions = {
  path: '/admin',
  httpOnly: true,
  secure: import.meta.env.PROD,
  sameSite: 'strict',
} as const;

const MAX_ATTEMPTS = 10;
const LOCKOUT_MS = 15 * 60 * 1000;

export const adminPassword = () => usablePassword(process.env.ADMIN_PASSWORD);

export function isSignedIn(astro: AstroGlobal): boolean {
  const password = adminPassword();
  return password !== null && tokenIsValid(astro.cookies.get(COOKIE)?.value, password);
}

/** Call first on every admin page. Returns a redirect when the visitor is not signed in. */
export function requireAdmin(astro: AstroGlobal): Response | null {
  astro.response.headers.set('Cache-Control', 'no-store');
  astro.response.headers.set('X-Frame-Options', 'DENY');
  return isSignedIn(astro) ? null : astro.redirect('/admin/', 303);
}

export async function signIn(astro: AstroGlobal, attempt: string): Promise<string | null> {
  const password = adminPassword();
  if (!password) return 'Sign-in is not set up yet.';

  const store = getStore({ name: 'sign-in-attempts', consistency: 'strong' });
  const visitor = createHash('sha256').update(astro.clientAddress).digest('hex');
  const record = (await store.get(visitor, { type: 'json' })) as { count: number; since: number } | null;
  const recent = record && Date.now() - record.since < LOCKOUT_MS ? record : { count: 0, since: Date.now() };

  if (recent.count >= MAX_ATTEMPTS) return 'Too many tries. Please wait 15 minutes and try again.';
  if (!passwordMatches(attempt, password)) {
    await store.setJSON(visitor, { ...recent, count: recent.count + 1 });
    return 'That password is not right. Please try again.';
  }

  await store.delete(visitor);
  astro.cookies.set(COOKIE, createToken(password), { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * 60 });
  return null;
}

export function signOut(astro: AstroGlobal): void {
  astro.cookies.delete(COOKIE, cookieOptions);
}
