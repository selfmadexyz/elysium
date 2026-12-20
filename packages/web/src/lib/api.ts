type EdenResponse<Data> =
  | { data: Data; error: null }
  | { data: null; error: { value: { message?: string } | null }; response: Response | undefined };

class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

export const edenFetcher = Object.assign(
  async (input: RequestInfo | URL, options?: RequestInit) => {
    const response = await fetch(input, options);
    if (response.ok) return response;
    try {
      await response.clone().json();
      return response;
    } catch {
      const headers = new Headers(response.headers);
      headers.delete('content-length');
      headers.delete('content-type');
      return new Response(null, { status: response.status, headers });
    }
  },
  { preconnect: fetch.preconnect },
);

export async function unwrap<Data>(request: Promise<EdenResponse<Data>>): Promise<NonNullable<Data>> {
  const result = await request;
  if (result.error) {
    if (!result.response) throw new ApiError('The API is unavailable');
    throw new ApiError(result.error.value?.message || 'The request failed', result.response.status);
  }
  if (result.data == null) throw new Error('The server sent an empty response');
  return result.data;
}
