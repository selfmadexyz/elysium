import { Elysia } from 'elysia';
import { z } from 'zod';

const errorResponse = z.object({
  error: z.string(),
  message: z.string(),
});

export const CommonModel = new Elysia({ name: 'Common.Model' }).model({
  error: errorResponse,
});
