import type { CreateExpressContextOptions } from '@trpc/server/adapters/express';
import { sessionTokenFromCookie, sessions } from './session.js';

export function createContext({ req, res }: CreateExpressContextOptions) {
  const token = req.header('x-modella-session') || sessionTokenFromCookie(req.header('cookie'));
  const userId = sessions.get(token) || null;
  return { req, res, userId };
}
export type Context = Awaited<ReturnType<typeof createContext>>;
