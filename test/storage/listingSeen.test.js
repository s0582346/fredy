/*
 * Copyright (c) 2026 by Christian Kellner.
 * Licensed under Apache-2.0 with Commons Clause and Attribution/Naming Clause
 */

import { vi, describe, it, expect, beforeEach } from 'vitest';

/**
 * Opening a listing marks it as seen for the user who opened it (`listing_seen`). The mark is per
 * user, reaches the overview and the detail read as `isSeen`, hides nothing, and goes away with the
 * listing.
 */
describe('listing seen mark', () => {
  let db;
  let listingsStorage;
  let seenStorage;
  let actions;

  beforeEach(async () => {
    vi.resetModules();
    const { addUsers, createTestDb } = await import('../helpers/testDb.js');
    db = await createTestDb();
    await addUsers('owner', 'friend', 'stranger');
    await db.execute(`INSERT INTO jobs (id, user_id, name, shared_with_user) VALUES ('job', 'owner', 'Berlin', '["friend"]')`);
    for (const id of ['a', 'b']) {
      await db.execute(
        `INSERT INTO listings (id, job_id, hash, provider, title, link, is_active, manually_deleted, created_at)
         VALUES (?, 'job', ?, 'immoscout', ?, ?, 1, 0, 1)`,
        [id, `hash-${id}`, `Listing ${id}`, `https://example.org/${id}`],
      );
    }

    vi.doMock('../../lib/services/similarity-check/similarityCache.js', () => ({
      removeEntry: vi.fn(),
      addEntry: vi.fn(),
    }));
    listingsStorage = await import('../../lib/services/storage/listingsStorage.js');
    seenStorage = await import('../../lib/services/storage/listingSeenStorage.js');
    actions = await import('../../lib/services/listings/listingActionService.js');
  });

  const seenIn = async (userId) => {
    const { result } = await listingsStorage.queryListings({ userId, pageSize: 50 });
    return Object.fromEntries(result.map((row) => [row.id, row.isSeen]));
  };

  it('is unset until the listing is opened, and per user', async () => {
    expect(await seenIn('owner')).toEqual({ a: 0, b: 0 });

    await seenStorage.markListingSeen('a', 'owner');

    expect(await seenIn('owner')).toEqual({ a: 1, b: 0 });
    // The job is shared, but the friend has not opened anything.
    expect(await seenIn('friend')).toEqual({ a: 0, b: 0 });
  });

  it('keeps a seen listing in the overview', async () => {
    await seenStorage.markListingSeen('a', 'owner');
    await seenStorage.markListingSeen('b', 'owner');

    const { totalNumber, result } = await listingsStorage.queryListings({ userId: 'owner', pageSize: 50 });
    expect(totalNumber).toBe(2);
    expect(result.map((row) => row.id).sort()).toEqual(['a', 'b']);
  });

  it('filters to the unseen or the seen listings when asked, per user', async () => {
    await seenStorage.markListingSeen('a', 'owner');
    const ids = async (userId, seenFilter) =>
      (await listingsStorage.queryListings({ userId, pageSize: 50, seenFilter })).result.map((row) => row.id).sort();

    expect(await ids('owner', false)).toEqual(['b']);
    expect(await ids('owner', true)).toEqual(['a']);
    expect(await ids('owner', null)).toEqual(['a', 'b']);
    // What the owner opened is no business of the friend's filter.
    expect(await ids('friend', false)).toEqual(['a', 'b']);
  });

  it('counts what the seen filter leaves', async () => {
    await seenStorage.markListingSeen('a', 'owner');

    const { totalNumber } = await listingsStorage.queryListings({ userId: 'owner', pageSize: 50, seenFilter: false });
    expect(totalNumber).toBe(1);
  });

  it('reaches the detail read', async () => {
    await seenStorage.markListingSeen('b', 'owner');

    expect((await listingsStorage.getListingById('b', 'owner', false)).isSeen).toBe(1);
    expect((await listingsStorage.getListingById('a', 'owner', false)).isSeen).toBe(0);
  });

  it('keeps the first time it was opened', async () => {
    await seenStorage.markListingSeen('a', 'owner', 1000);
    await seenStorage.markListingSeen('a', 'owner', 2000);

    expect(await seenStorage.getListingSeenAt('a', 'owner')).toBe(1000);
    expect(await seenStorage.getListingSeenAt('a', 'friend')).toBeNull();
  });

  it('goes away with the listing', async () => {
    await seenStorage.markListingSeen('a', 'owner');
    await db.execute(`DELETE FROM listings WHERE id = 'a'`);

    expect(await db.get(`SELECT COUNT(*) AS n FROM listing_seen`)).toEqual({ n: 0 });
  });

  it('is marked through the service by anyone the job is shared with', async () => {
    expect(await actions.markListingSeenFor({ id: 'friend' }, 'a')).toEqual({ ok: true, seen: true });
    expect(await seenIn('friend')).toEqual({ a: 1, b: 0 });
  });

  it('is refused for a listing the user may not see, and records nothing', async () => {
    const refused = await actions.markListingSeenFor({ id: 'stranger' }, 'a');

    expect(refused.ok).toBe(false);
    expect(refused.reason).toBe('forbidden');
    expect(await seenStorage.getListingSeenAt('a', 'stranger')).toBeNull();
  });

  it('is refused without a listing id', async () => {
    const refused = await actions.markListingSeenFor({ id: 'owner' }, undefined);

    expect(refused.ok).toBe(false);
    expect(refused.reason).toBe('invalid');
  });
});
