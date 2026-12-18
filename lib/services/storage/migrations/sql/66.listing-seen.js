/*
 * Copyright (c) 2026 by Christian Kellner.
 * Licensed under Apache-2.0 with Commons Clause and Attribution/Naming Clause
 */

/**
 * Which listings a user has already opened.
 *
 * One row per user and listing, so the pair is the primary key and marking a listing twice is the
 * same row. Per user rather than a column on `listings`: a job can be shared, and one person having
 * looked at a flat says nothing about whether the other has.
 *
 * `seen_at` is when the listing was first opened, in milliseconds like every other time Fredy
 * stores. Both foreign keys cascade, so the row goes with the listing or the user and nothing has to
 * remember to clean up after either.
 *
 * Written for both databases: the column types are the ones each side uses for a time.
 *
 * @param {{ dialect: 'sqlite' | 'postgres', execute: Function }} tx
 */
export async function up(tx) {
  const time = tx.dialect === 'postgres' ? 'BIGINT' : 'INTEGER';
  await tx.execute(`CREATE TABLE IF NOT EXISTS listing_seen
  (
    listing_id TEXT    NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
    user_id    TEXT    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    seen_at    ${time} NOT NULL,
    PRIMARY KEY (listing_id, user_id)
  )`);
}
