import { createApp } from '@backend/app';
import { db } from '@backend/lib/db';
import { z } from 'zod';

const cause = new Error('private database cause');
const app = createApp()
  .get('/test/unexpected', async () => {
    throw new Error('private unexpected detail', { cause });
  })
  .get('/test/not-found', ({ status }) => status(404, { error: 'Not Found', message: 'Post 1 is not yours' }))
  .get('/test/thrown-status', ({ status }) => {
    throw status(409, { error: 'Conflict', message: 'Title already taken' });
  })
  .get('/test/thrown-server-status', ({ status }) => {
    throw status(503, { error: 'Service Unavailable', message: 'private upstream outage' });
  })
  .get('/test/coded-error', () => {
    throw Object.assign(new Error('private coded detail'), { code: 404 });
  })
  .post('/test/body', ({ body }) => body, { body: z.object({ title: z.string('Title must be text') }) });

const requests = {
  unexpected: new Request('http://localhost/test/unexpected'),
  notFound: new Request('http://localhost/test/not-found'),
  thrownStatus: new Request('http://localhost/test/thrown-status'),
  thrownServerStatus: new Request('http://localhost/test/thrown-server-status'),
  codedError: new Request('http://localhost/test/coded-error'),
  missingRoute: new Request('http://localhost/test/missing'),
  validation: new Request('http://localhost/test/body', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: { password: 'validation-secret-sentinel' } }),
  }),
  parse: new Request('http://localhost/test/body', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  }),
};

const responses = Object.fromEntries(
  await Promise.all(
    Object.entries(requests).map(async ([name, request]) => {
      const response = await app.handle(request);
      return [name, { status: response.status, body: await response.json() }];
    }),
  ),
);

const documentation = await app.handle(new Request('http://localhost/api/swagger/json'));
const specification =
  documentation.status === 200
    ? ((await documentation.json()) as {
        openapi?: string;
        info?: { title?: string };
        paths?: Record<string, unknown>;
        components?: { schemas?: Record<string, { properties?: { body?: { maxLength?: number } } }> };
      })
    : undefined;
console.log(
  JSON.stringify({
    ...responses,
    documentation: {
      status: documentation.status,
      contentType: documentation.headers.get('content-type'),
      openapi: specification?.openapi,
      title: specification?.info?.title,
      paths: Object.keys(specification?.paths ?? {}),
      createPostBodyMaxLength: specification?.components?.schemas?.['post.create']?.properties?.body?.maxLength,
    },
  }),
);
await db.$client.end();
