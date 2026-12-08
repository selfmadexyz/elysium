import { describe, expect, it } from 'bun:test';
import { app } from '@backend/app';

describe('backend app', () => {
  it('can be imported without opening a listening socket', () => {
    expect(app.server).toBeNull();
    expect(typeof app.fetch).toBe('function');
  });

  it('serves health checks through the in-memory handler', async () => {
    const response = await app.handle(new Request('http://localhost/api/health/'));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ success: true, status: 'healthy' });
  });

  it('rejects unauthenticated post reads', async () => {
    const response = await app.handle(new Request('http://localhost/api/posts/'));

    expect(response.status).toBe(401);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual({
      error: 'Unauthorized',
      message: 'Authentication required',
    });
  });

  it.each(['production', 'test'])('handles errors with NODE_ENV=%s', async (nodeEnv) => {
    // A separate process exercises the real environment without changing shared imports.
    const child = Bun.spawn([process.execPath, new URL('./fixtures/error-responses.ts', import.meta.url).pathname], {
      env: { ...process.env, NODE_ENV: nodeEnv },
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);

    expect(exitCode).toBe(0);
    const responses = JSON.parse(stdout);
    const isProduction = nodeEnv === 'production';
    expect(responses.documentation.status).toBe(isProduction ? 404 : 200);
    if (isProduction) {
      expect(responses.documentation.openapi).toBeUndefined();
    } else {
      expect(responses.documentation.contentType).toContain('application/json');
      expect(responses.documentation.openapi).toMatch(/^3\./);
      expect(responses.documentation.title).toBe('Starter API');
      expect(responses.documentation.paths).toContain('/api/posts/');
      expect(responses.documentation.createPostBodyMaxLength).toBe(20_000);
    }
    expect(responses.unexpected).toEqual({
      status: 500,
      body: {
        error: 'Internal Server Error',
        message: isProduction ? 'Something went wrong' : 'private unexpected detail',
      },
    });
    expect(responses.notFound).toEqual({
      status: 404,
      body: { error: 'Not Found', message: 'Post 1 is not yours' },
    });
    expect(responses.thrownStatus).toEqual({
      status: 409,
      body: { error: 'Conflict', message: 'Title already taken' },
    });
    expect(responses.thrownServerStatus).toEqual({
      status: 500,
      body: {
        error: 'Internal Server Error',
        message: isProduction
          ? 'Something went wrong'
          : '{"error":"Service Unavailable","message":"private upstream outage"}',
      },
    });
    expect(responses.codedError).toEqual({
      status: 500,
      body: {
        error: 'Internal Server Error',
        message: isProduction ? 'Something went wrong' : 'private coded detail',
      },
    });
    expect(responses.missingRoute).toEqual({
      status: 404,
      body: { error: 'Not Found', message: 'Route not found' },
    });
    expect(responses.parse).toEqual({
      status: 400,
      body: { error: 'Parse Error', message: 'Invalid request format' },
    });
    expect(responses.validation.status).toBe(400);
    expect(responses.validation.body.error).toBe('Validation Error');
    expect(responses.validation.body.message).toBe('Title must be text');
    expect('details' in responses.validation.body).toBe(!isProduction);
    expect(stderr).toContain('private unexpected detail');
    expect(stderr).toContain('private database cause');
    expect(stderr).toContain('error-responses.ts:');
    expect(stderr).not.toContain('validation-secret-sentinel');
    expect(stderr).toContain('private upstream outage');
    expect(stderr).toContain('private coded detail');
    expect(stderr).not.toContain('/test/thrown-status');
    expect(stderr).not.toContain('/test/not-found');
  });
});
