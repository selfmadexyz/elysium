type EdenResponse<Data> = { data: Data; error: null } | { data: null; error: { value: { message?: string } } };

export async function unwrap<Data>(request: Promise<EdenResponse<Data>>): Promise<NonNullable<Data>> {
  const response = await request;
  if (response.error) throw new Error(response.error.value.message || 'The request failed');
  if (response.data == null) throw new Error('The server sent an empty response');
  return response.data;
}
