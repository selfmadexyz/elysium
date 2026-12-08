import { afterAll, describe, expect, it } from 'bun:test';
import { app } from '@backend/app';
import { table } from '@backend/database/schema';
import { db } from '@backend/lib/db';
import { eq, inArray, like } from 'drizzle-orm';

const runDatabaseTests = process.env.RUN_DATABASE_TESTS === '1';
const describeDatabase = runDatabaseTests ? describe : describe.skip;
const ip = `192.0.2.${Math.floor(Math.random() * 250) + 1}`;
const testId = crypto.randomUUID();
const staleKey = `rate-limit-test-stale-${testId}`;
const recentKey = `rate-limit-test-recent-${testId}`;
const longestWindowMs = 60_000;
const clientIp = `198.51.100.${Math.floor(Math.random() * 250) + 1}`;

const requestReset = (clientIp: string) =>
  app.handle(
    new Request('http://localhost:3001/api/auth/request-password-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000', 'X-Forwarded-For': clientIp },
      body: JSON.stringify({ email: 'nobody@example.invalid', redirectTo: '/reset-password' }),
    }),
  );

describeDatabase('auth rate limiting', () => {
  afterAll(async () => {
    await db.delete(table.rateLimit).where(like(table.rateLimit.key, `${ip}%`));
    await db.delete(table.rateLimit).where(like(table.rateLimit.key, '192.0.2.252%'));
    await db.delete(table.rateLimit).where(inArray(table.rateLimit.key, [staleKey, recentKey]));
    await db.delete(table.rateLimit).where(like(table.rateLimit.key, `${clientIp}|%`));
  });

  it('stores counters in PostgreSQL and limits password reset requests per client', async () => {
    const statuses = [];
    for (let attempt = 0; attempt < 4; attempt++) {
      statuses.push((await requestReset(ip)).status);
    }

    expect(statuses).toEqual([200, 200, 200, 429]);
    const rows = await db
      .select()
      .from(table.rateLimit)
      .where(like(table.rateLimit.key, `${ip}%`));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.key).toContain('/request-password-reset');
    expect(rows[0]?.count).toBe(3);
    expect((await requestReset('192.0.2.252')).status).not.toBe(429);
  });

  const getSession = () =>
    app.handle(
      new Request('http://localhost:3001/api/auth/get-session', {
        headers: { Origin: 'http://localhost:3000', 'X-Forwarded-For': clientIp },
      }),
    );
  const storedKeys = async () =>
    (
      await db
        .select()
        .from(table.rateLimit)
        .where(inArray(table.rateLimit.key, [staleKey, recentKey]))
    ).map((row) => row.key);

  it('deletes rows idle for longer than the longest window when a client returns, so the table does not grow without a scheduled job', async () => {
    const clientKey = `${clientIp}|/get-session`;
    expect((await getSession()).status).toBe(200);
    expect(await db.select().from(table.rateLimit).where(eq(table.rateLimit.key, clientKey))).toHaveLength(1);

    const now = Date.now();
    await db.insert(table.rateLimit).values([
      { id: staleKey, key: staleKey, count: 1, lastRequest: now - 24 * 60 * 60 * 1000 },
      { id: recentKey, key: recentKey, count: 1, lastRequest: now },
    ]);
    await db
      .update(table.rateLimit)
      .set({ lastRequest: now - longestWindowMs - 5_000 })
      .where(eq(table.rateLimit.key, clientKey));
    expect(await storedKeys()).toEqual(expect.arrayContaining([staleKey, recentKey]));

    expect((await getSession()).status).toBe(200);
    for (let attempt = 0; attempt < 50 && (await storedKeys()).includes(staleKey); attempt++) {
      await Bun.sleep(20);
    }

    expect(await storedKeys()).toEqual([recentKey]);
  });
});
