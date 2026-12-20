import { describe, expect, it } from 'bun:test';
import { unwrap } from '@frontend/lib/api';

describe('unwrap', () => {
  it('returns the data of a successful response, so hooks get the payload itself', async () => {
    expect(await unwrap(Promise.resolve({ data: { id: 7 }, error: null }))).toEqual({ id: 7 });
  });

  it("throws the API's error message, so pages and toasts show what the server said", async () => {
    const failed = unwrap(
      Promise.resolve({
        data: null,
        response: new Response(null, { status: 404 }),
        error: { value: { message: 'Post not found' } },
      }),
    );

    await expect(failed).rejects.toMatchObject({ message: 'Post not found', status: 404 });
  });

  it('throws a fallback message when the error has none, so a toast is never empty', async () => {
    await expect(
      unwrap(Promise.resolve({ data: null, response: new Response(null, { status: 503 }), error: { value: null } })),
    ).rejects.toThrow('The request failed');
    await expect(
      unwrap(Promise.resolve({ data: null, response: new Response(null, { status: 401 }), error: { value: {} } })),
    ).rejects.toMatchObject({ message: 'The request failed', status: 401 });
    await expect(
      unwrap(
        Promise.resolve({
          data: null,
          response: new Response(null, { status: 401 }),
          error: { value: { message: '' } },
        }),
      ),
    ).rejects.toThrow('The request failed');
  });

  it('throws when a successful response has no data, so a page never renders undefined as content', async () => {
    await expect(unwrap(Promise.resolve({ data: undefined, error: null }))).rejects.toThrow(
      'The server sent an empty response',
    );
    await expect(unwrap(Promise.resolve({ data: null as { id: number } | null, error: null }))).rejects.toThrow(
      'The server sent an empty response',
    );
  });
});
