import { routeTree } from '@frontend/routeTree.gen';
import { MutationCache, QueryClient, type QueryKey } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import { toast } from 'sonner';

export function getRouter() {
  const queryClient: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: (_data, _variables, _context, mutation) => {
        if (mutation.meta?.invalidates) queryClient.invalidateQueries({ queryKey: mutation.meta.invalidates });
        if (mutation.meta?.successMessage) toast.success(mutation.meta.successMessage);
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
  });

  setupRouterSsrQueryIntegration({ router, queryClient });

  return router;
}

declare module '@tanstack/react-query' {
  // biome-ignore lint/style/useConsistentTypeDefinitions: module augmentation merges only into an interface
  interface Register {
    mutationMeta: { invalidates?: QueryKey; successMessage?: string };
  }
}

declare module '@tanstack/react-router' {
  // biome-ignore lint/style/useConsistentTypeDefinitions: module augmentation merges only into an interface
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
