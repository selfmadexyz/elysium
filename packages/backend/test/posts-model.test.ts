import { describe, expect, it } from 'bun:test';
import { listPostsQuery, postIdParams, postSchema } from '@backend/modules/posts/model';
import { createPostSchema, updatePostSchema } from '@elysium/contracts/posts';

describe('post contracts', () => {
  it('returns only public fields and enforces the stored title and integer limits', () => {
    const post = { id: 7, title: ` ${'🌙'.repeat(253)} `, body: 'Body', authorId: 'alice' };
    expect(postSchema.parse({ ...post, privateNote: 'internal' })).toEqual(post);
    expect(postSchema.safeParse({ ...post, title: '🌙'.repeat(256) }).success).toBe(false);
    expect(postSchema.safeParse({ ...post, id: '7' }).success).toBe(false);
    expect(postSchema.safeParse({ ...post, id: 2_147_483_648 }).success).toBe(false);
  });

  it('caps a body at 20 000 characters, so the form and the API reject the same posts', () => {
    expect(createPostSchema.safeParse({ title: 'Title', body: 'a'.repeat(20_000) }).success).toBe(true);
    const tooLong = createPostSchema.safeParse({ title: 'Title', body: 'a'.repeat(20_001) });
    expect(tooLong.success).toBe(false);
    expect(tooLong.error?.issues[0]?.path).toEqual(['body']);
  });

  it('caps a title at 255 characters, the varchar(255) column it is stored in', () => {
    expect(createPostSchema.safeParse({ title: 'a'.repeat(255), body: 'Body' }).success).toBe(true);
    const tooLong = createPostSchema.safeParse({ title: 'a'.repeat(256), body: 'Body' });
    expect(tooLong.error?.issues[0]?.path).toEqual(['title']);
    const empty = createPostSchema.safeParse({ title: '', body: 'Body' });
    expect(empty.error?.issues[0]?.path).toEqual(['title']);
  });

  it('requires a body, so a post never saves with nothing to read', () => {
    expect(createPostSchema.safeParse({ title: 'Title', body: '' }).error?.issues[0]?.path).toEqual(['body']);
  });

  it('drops authorId and id from a request, so a caller can neither pick the author nor the row it writes', () => {
    expect(createPostSchema.parse({ title: 'New', body: 'Body', authorId: 'other-user', id: 7 })).toEqual({
      title: 'New',
      body: 'Body',
    });
    expect(updatePostSchema.parse({ title: 'New', authorId: 'other-user', id: 7 })).toEqual({ title: 'New' });
  });

  it('rejects an update with no field, so a PUT always changes something', () => {
    expect(updatePostSchema.safeParse({}).success).toBe(false);
    expect(updatePostSchema.safeParse({ body: 'New body' }).data).toEqual({ body: 'New body' });
  });

  it('reads post IDs and pagination from strings as Postgres integers, so an out-of-range ID never reaches a query', () => {
    expect(postIdParams.parse({ id: '42' })).toEqual({ id: 42 });
    expect(postIdParams.safeParse({ id: '2147483648' }).success).toBe(false);
    expect(postIdParams.safeParse({ id: '0' }).success).toBe(false);
    expect(postIdParams.safeParse({ id: '1.5' }).success).toBe(false);
    expect(postIdParams.safeParse({ id: 'abc' }).error?.issues[0]?.message).toBe('Invalid post ID');
    expect(listPostsQuery.parse({ limit: '100', offset: '0' })).toEqual({ limit: 100, offset: 0 });
    expect(listPostsQuery.parse({})).toEqual({});
    expect(listPostsQuery.safeParse({ limit: '101' }).success).toBe(false);
    expect(listPostsQuery.safeParse({ limit: '0' }).success).toBe(false);
    expect(listPostsQuery.safeParse({ limit: '1.5' }).success).toBe(false);
    expect(listPostsQuery.safeParse({ offset: '-1' }).success).toBe(false);
  });
});
