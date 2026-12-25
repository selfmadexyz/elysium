import { expect, it, spyOn } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createServerEntry } from '@tanstack/react-start/server';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { useDeletePost, usePosts } from './posts';

type DeletePost = ReturnType<typeof useDeletePost>['mutateAsync'];

function Posts({ onReady }: { onReady: (remove: DeletePost) => void }) {
  usePosts(1);
  onReady(useDeletePost().mutateAsync);
  return null;
}

it('fetches one extra post and checks deletion results, so pagination and failed deletes stay visible', async () => {
  const previous = process.env.API_INTERNAL_URL;
  process.env.API_INTERNAL_URL = 'https://internal.example';
  const fetchRequest = spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json([{ id: 21 }]))
    .mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ success: false }));
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  let deletePost: DeletePost;

  try {
    const handle = createServerEntry({
      fetch: async () => {
        renderToString(
          createElement(
            QueryClientProvider,
            { client: queryClient },
            createElement(Posts, {
              onReady: (remove) => {
                deletePost = remove;
              },
            }),
          ),
        );
        const posts = await queryClient.getQueryCache().getAll()[0]?.fetch();
        await deletePost(21);
        await expect(deletePost(22)).rejects.toThrow('The post was not deleted');
        return Response.json(posts);
      },
    });
    const response = await handle.fetch(new Request('https://public.example/posts'), {});
    expect(await response.json()).toEqual({
      posts: [{ id: 21 }],
      hasNextPage: false,
    });
    expect(fetchRequest.mock.calls[0]?.[0]).toBe('https://internal.example/api/posts?limit=21&offset=20');
    expect(fetchRequest.mock.calls[1]?.[0]).toBe('https://internal.example/api/posts/21');
  } finally {
    queryClient.clear();
    fetchRequest.mockRestore();
    if (previous === undefined) delete process.env.API_INTERNAL_URL;
    else process.env.API_INTERNAL_URL = previous;
  }
});
