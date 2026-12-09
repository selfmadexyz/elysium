import { z } from 'zod';

export const createPostSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255, 'Title is too long'),
  body: z.string().min(1, 'Body is required').max(20_000, 'Body is too long'),
});

export const updatePostSchema = createPostSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide a title or a body');

export const postSchema = z.object({
  id: z.int(),
  title: z.string(),
  body: z.string(),
  authorId: z.string(),
});

export type CreatePostRequest = z.infer<typeof createPostSchema>;
export type UpdatePostRequest = z.infer<typeof updatePostSchema>;
export type PostResponse = z.infer<typeof postSchema>;
