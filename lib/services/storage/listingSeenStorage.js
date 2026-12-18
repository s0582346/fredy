/*
 * Copyright (c) 2026 by Christian Kellner.
 * Licensed under Apache-2.0 with Commons Clause and Attribution/Naming Clause
 */

/**
 * Which listings a user has already opened (`listing_seen`).
 *
 * A mark, not a filter: nothing here hides a listing or keeps it out of a result. The overview only
 * shows the mark, so someone going through a long list can tell what they have already looked at.
 *
 * No access check here: the storage addresses a listing by id alone. Callers go through
 * `listingActionService.js`, which checks first.
 */

import db from './db.js';

/**
 * Mark a listing as seen by a user. Idempotent: the first time stays the one recorded.
 *
 * @param {string} listingId
 * @param {string} userId
 * @param {number} [now] - When it was opened, in milliseconds. Defaults to the current time.
 * @returns {Promise<{seen: boolean}>} Whether the listing is marked now.
 */
export const markListingSeen = async (listingId, userId, now = Date.now()) => {
  if (!listingId || !userId) return { seen: false };
  await db.execute(
    `INSERT INTO listing_seen (listing_id, user_id, seen_at)
     VALUES (@listingId, @userId, @now)
     ON CONFLICT (listing_id, user_id) DO NOTHING`,
    { listingId, userId, now },
  );
  return { seen: true };
};

/**
 * When a user first opened a listing, or null if they never have.
 *
 * @param {string} listingId
 * @param {string} userId
 * @returns {Promise<number|null>}
 */
export const getListingSeenAt = async (listingId, userId) => {
  if (!listingId || !userId) return null;
  const row = await db.get(
    `SELECT seen_at AS "seenAt" FROM listing_seen WHERE listing_id = @listingId AND user_id = @userId`,
    { listingId, userId },
  );
  return row == null ? null : Number(row.seenAt);
};
