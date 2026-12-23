import { postsTable } from '@backend/database/schema';
import { createPostSchema, updatePostSchema } from '@elysium/contracts/posts';
import { createSelectSchema } from 'drizzle-zod';
import { Elysia } from 'elysia';
import { z } from 'zod';

export const postSchema = createSelectSchema(postsTable).pick({
  id: true,
  title: true,
  body: true,
  authorId: true,
});

export type PostResponse = z.infer<typeof postSchema>;

export const listPostsQuery = z.object({
  limit: z.coerce.number<number>().int().min(1).max(100).optional(),
  offset: z.coerce.number<number>().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
});

const invalidPostId = 'Invalid post ID';

export const postIdParams = z.object({
  id: z.coerce.number<number>(invalidPostId).int(invalidPostId).min(1, invalidPostId).max(2_147_483_647, invalidPostId),
});

export const PostModel = new Elysia({ name: 'Post.Model' }).model({
  post: postSchema,
  'post.create': createPostSchema,
  'post.update': updatePostSchema,
});

export type ListPostsQuery = z.infer<typeof listPostsQuery>;
