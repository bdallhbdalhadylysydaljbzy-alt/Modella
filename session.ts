import { randomBytes } from 'node:crypto';

export const sessions = new Map<string, string>();
export const LOCAL_USER_ID = 'local-owner';
export const SESSION_COOKIE = 'modella_session';

export function createSession() {
  const token = randomBytes(32).toString('hex');
  sessions.set(token, LOCAL_USER_ID);
  return token;
}

export function sessionTokenFromCookie(cookieHeader?: string) {
  if (!cookieHeader) return '';
  const pair = cookieHeader.split(';').map((value) => value.trim()).find((value) => value.startsWith(`${SESSION_COOKIE}=`));
  return pair ? decodeURIComponent(pair.slice(SESSION_COOKIE.length + 1)) : '';
}
