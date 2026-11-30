import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { router, publicProcedure, protectedProcedure } from './trpc.js';
import { createSession, LOCAL_USER_ID, SESSION_COOKIE, sessions } from './session.js';
import { listDesigns, updateDesign } from './store.js';
import { generateFashionImage } from './imageGeneration.js';

export const appRouter = router({
  auth: router({
    login: publicProcedure.input(z.object({ password: z.string().min(1) })).mutation(({ input, ctx }) => {
      const expected = process.env.APP_PASSWORD || (process.env.NODE_ENV === 'production' ? '' : 'modella-demo');
      if (!expected) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'لم يتم إعداد كلمة مرور الاستوديو على الخادم.' });
      if (input.password !== expected) throw new TRPCError({ code: 'UNAUTHORIZED', message: 'كلمة المرور غير صحيحة.' });
      const token = createSession();
      ctx.res.cookie(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 });
      return { token, user: { id: LOCAL_USER_ID, name: 'صاحب الاستوديو' } };
    }),
    me: protectedProcedure.query(({ ctx }) => ({ user: { id: ctx.userId, name: 'صاحب الاستوديو' } })),
    logout: protectedProcedure.mutation(({ ctx }) => {
      for (const [token, userId] of sessions.entries()) if (userId === ctx.userId) sessions.delete(token);
      ctx.res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
      return { ok: true };
    }),
  }),
  studio: router({
    list: protectedProcedure.query(({ ctx }) => listDesigns(ctx.userId)),
    generate: protectedProcedure.input(z.object({ designId: z.string().uuid() })).mutation(async ({ ctx, input }) => {
      const design = (await listDesigns(ctx.userId)).find((row) => row.id === input.designId);
      if (!design) throw new TRPCError({ code: 'NOT_FOUND', message: 'التصميم غير موجود.' });
      try {
        const output = await generateFashionImage(design);
        await updateDesign(design.id, ctx.userId, { resultImage: output.resultImage, status: 'completed' });
        return { status: 'completed' as const, resultImage: output.resultImage };
      } catch (error) {
        const message = error instanceof Error ? error.message : 'تعذر الاتصال بمحرك التوليد.';
        await updateDesign(design.id, ctx.userId, { status: 'failed' });
        throw new TRPCError({ code: 'PRECONDITION_FAILED', message });
      }
    }),
  }),
});

export type AppRouter = typeof appRouter;
