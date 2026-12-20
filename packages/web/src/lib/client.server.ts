import '@tanstack/react-start/server-only';
import { treaty } from '@elysiajs/eden';
import type { App } from '@elysium/backend/app';
import { getResponseHeaders } from '@tanstack/react-start/server';
import { z } from 'zod';
import { edenFetcher } from './api';

const internalOrigin = z
  .url({ protocol: /^https?$/ })
  .transform((value) => new URL(value))
  .refine((url) => url.pathname === '/' && !url.username && !url.password && !url.search && !url.hash);

export function createServerClient(request: Request) {
  const parsed = internalOrigin.safeParse(process.env.API_INTERNAL_URL);
  if (!parsed.success) throw new Error('API_INTERNAL_URL must be an HTTP(S) origin');

  const cookie = request.headers.get('cookie');
  return treaty<App>(parsed.data.origin, {
    fetcher: edenFetcher,
    onResponse(response) {
      for (const cookie of response.headers.getSetCookie()) {
        getResponseHeaders().append('set-cookie', cookie);
      }
    },
    headers: cookie ? { cookie } : {},
    fetch: { cache: 'no-store', redirect: 'error' },
    onRequest: () => ({ signal: AbortSignal.any([request.signal, AbortSignal.timeout(5000)]) }),
  });
}
