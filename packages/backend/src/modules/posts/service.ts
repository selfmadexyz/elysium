import { table } from '@backend/database/schema';
import { db } from '@backend/lib/db';
import type { ListPostsQuery, PostResponse } from '@backend/modules/posts/model';
import type { CreatePostRequest, UpdatePostRequest } from '@elysium/contracts/posts';
import { and, desc, eq } from 'drizzle-orm';

type UpdatePostArgs = { id: number; authorId: string; request: UpdatePostRequest };

const postColumns = {
  id: table.postsTable.id,
  title: table.postsTable.title,
  body: table.postsTable.body,
  authorId: table.postsTable.authorId,
} satisfies Pick<typeof table.postsTable, keyof PostResponse>;

export const postsService = {
  async list(authorId: string, pagination: ListPostsQuery = {}): Promise<PostResponse[]> {
    return db
      .select(postColumns)
      .from(table.postsTable)
      .where(eq(table.postsTable.authorId, authorId))
      .orderBy(desc(table.postsTable.id))
      .limit(pagination.limit ?? 20)
      .offset(pagination.offset ?? 0);
  },

  async get(id: number, authorId: string): Promise<PostResponse | undefined> {
    const [post] = await db
      .select(postColumns)
      .from(table.postsTable)
      .where(and(eq(table.postsTable.id, id), eq(table.postsTable.authorId, authorId)))
      .limit(1);
    return post;
  },

  async create(authorId: string, request: CreatePostRequest): Promise<PostResponse> {
    const [post] = await db
      .insert(table.postsTable)
      .values({ ...request, authorId })
      .returning(postColumns);
    if (!post) throw new Error('Post insert returned no row');
    return post;
  },

  async update({ id, authorId, request }: UpdatePostArgs): Promise<PostResponse | undefined> {
    const [post] = await db
      .update(table.postsTable)
      .set(request)
      .where(and(eq(table.postsTable.id, id), eq(table.postsTable.authorId, authorId)))
      .returning(postColumns);
    return post;
  },

  async delete(id: number, authorId: string): Promise<boolean> {
    const deleted = await db
      .delete(table.postsTable)
      .where(and(eq(table.postsTable.id, id), eq(table.postsTable.authorId, authorId)))
      .returning({ id: table.postsTable.id });
    return deleted.length > 0;
  },
};
