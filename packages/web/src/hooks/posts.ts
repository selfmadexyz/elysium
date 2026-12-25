import type { Treaty } from '@elysiajs/eden';
import type { CreatePostRequest, UpdatePostRequest } from '@elysium/contracts/posts';
import { unwrap } from '@frontend/lib/api';
import { getClient } from '@frontend/lib/client';
import { useMutation, useQuery } from '@tanstack/react-query';

const POSTS_PAGE_SIZE = 20;

export type PostResponse = Treaty.Data<ReturnType<typeof getClient>['api']['posts']['get']>[number];

export function usePosts(page = 0) {
  return useQuery({
    queryKey: ['posts', { page, pageSize: POSTS_PAGE_SIZE }],
    queryFn: async () => {
      const posts = await unwrap(
        getClient().api.posts.get({ query: { limit: POSTS_PAGE_SIZE + 1, offset: page * POSTS_PAGE_SIZE } }),
      );
      return { posts: posts.slice(0, POSTS_PAGE_SIZE), hasNextPage: posts.length > POSTS_PAGE_SIZE };
    },
  });
}

export function useCreatePost() {
  return useMutation({
    mutationFn: (request: CreatePostRequest) => unwrap(getClient().api.posts.post(request)),
    meta: { invalidates: ['posts'], successMessage: 'Post created successfully!' },
  });
}

export function useUpdatePost() {
  return useMutation({
    mutationFn: ({ id, ...request }: { id: number } & UpdatePostRequest) =>
      unwrap(getClient().api.posts({ id }).put(request)),
    meta: { invalidates: ['posts'], successMessage: 'Post updated successfully!' },
  });
}

export function useDeletePost() {
  return useMutation({
    mutationFn: async (postId: number) => {
      const { success } = await unwrap(getClient().api.posts({ id: postId }).delete());
      if (!success) throw new Error('The post was not deleted');
    },
    meta: { invalidates: ['posts'], successMessage: 'Post deleted successfully!' },
  });
}
