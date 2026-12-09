import { CommonModel } from '@backend/lib/models';
import { authMiddleware } from '@backend/modules/auth/middleware';
import { listPostsQuery, PostModel, postIdParams } from '@backend/modules/posts/model';
import { postsService } from '@backend/modules/posts/service';
import { postSchema } from '@elysium/contracts/posts';
import { Elysia } from 'elysia';
import { z } from 'zod';

const postNotFound = { error: 'Not Found', message: 'Post not found' };

export const posts = new Elysia({
  name: 'posts',
  prefix: '/posts',
  tags: ['Posts'],
})
  .use(authMiddleware)
  .use(CommonModel)
  .use(PostModel)
  .get(
    '/',
    async ({ query, user }) => {
      return await postsService.list(user.id, query);
    },
    {
      auth: true,
      query: listPostsQuery,
      detail: {
        description: 'Get a page of your posts, newest first',
        summary: 'List your posts',
      },
      response: {
        200: z.array(postSchema),
        400: 'error',
        401: 'error',
        500: 'error',
      },
    },
  )
  .get(
    '/:id',
    async ({ params, user, status }) => {
      return (await postsService.get(params.id, user.id)) ?? status(404, postNotFound);
    },
    {
      auth: true,
      params: postIdParams,
      detail: {
        description: 'Get a post by ID',
      },
      response: {
        200: 'post',
        400: 'error',
        401: 'error',
        404: 'error',
        500: 'error',
      },
    },
  )
  .post(
    '/',
    async ({ body, user }) => {
      return await postsService.create(user.id, body);
    },
    {
      auth: true,
      body: 'post.create',
      detail: {
        description: 'Create a new post (requires authentication)',
      },
      response: {
        200: 'post',
        400: 'error',
        401: 'error',
        500: 'error',
      },
    },
  )
  .put(
    '/:id',
    async ({ params, body, user, status }) => {
      return (
        (await postsService.update({ id: params.id, authorId: user.id, request: body })) ?? status(404, postNotFound)
      );
    },
    {
      auth: true,
      params: postIdParams,
      body: 'post.update',
      detail: {
        description: 'Update an existing post (requires authentication)',
      },
      response: {
        200: 'post',
        400: 'error',
        401: 'error',
        404: 'error',
        500: 'error',
      },
    },
  )
  .delete(
    '/:id',
    async ({ params, user, status }) => {
      if (!(await postsService.delete(params.id, user.id))) return status(404, postNotFound);
      return { success: true };
    },
    {
      auth: true,
      params: postIdParams,
      detail: {
        description: 'Delete a post (requires authentication)',
      },
      response: {
        200: z.object({ success: z.boolean() }),
        400: 'error',
        401: 'error',
        404: 'error',
        500: 'error',
      },
    },
  );
