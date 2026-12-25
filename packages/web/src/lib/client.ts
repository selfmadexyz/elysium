import { treaty } from '@elysiajs/eden';
import type { App } from '@elysium/backend/app';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { edenFetcher } from './api';
import { createServerClient } from './client.server';

export function createBrowserClient(origin: string) {
  return treaty<App>(origin, { fetcher: edenFetcher, fetch: { credentials: 'include' } });
}

export const getClient = createIsomorphicFn()
  .client(() => createBrowserClient(window.location.origin))
  .server(() => createServerClient(getRequest()));
