/*
 * Copyright (c) 2026 by Christian Kellner.
 * Licensed under Apache-2.0 with Commons Clause and Attribution/Naming Clause
 */

import { useEffect, useRef } from 'react';

/**
 * The app scrolls inside its content column, not in the window, so a scroll position can only be
 * read from and written to that element.
 * @type {string}
 */
const SCROLL_CONTAINER_SELECTOR = '.app__content';

/** Prefix for the sessionStorage keys holding one saved position per view. */
const STORAGE_PREFIX = 'fredy:scroll:';

/**
 * @param {string} key
 * @returns {number} The last saved offset for that key, 0 when there is none.
 */
function readSaved(key) {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_PREFIX + key);
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

/**
 * @param {string} key
 * @param {number} value
 * @returns {void}
 */
function writeSaved(key, value) {
  try {
    window.sessionStorage.setItem(STORAGE_PREFIX + key, String(value));
  } catch {
    // A full or blocked storage must not break scrolling.
  }
}

/**
 * The scroll listener of one view: it saves the container's offset, but only while the view's own
 * content is still on the page.
 *
 * Opening a listing swaps the page in one commit, and React Router runs that as a transition, so the
 * listener is only taken off after the browser has painted. In between, the container holds the
 * detail page's short loading state, the browser clamps its offset to near the top and fires a
 * scroll event - and saving that overwrote the position the user had left the list at, so coming
 * back restored the top of the list. A scroll the view's content is no longer part of is not the
 * view's scroll, so it is ignored.
 *
 * By the time that scroll arrives React has also emptied the view's ref, so an empty ref means the
 * view is gone too, not "save as before". The listener is attached after the first render, when the
 * ref is already set.
 *
 * @param {{scrollTop: number}} container The scroll container.
 * @param {(() => ({isConnected: boolean}|null|undefined))|null} getRoot Reads the view's root
 *   element from its ref. Null when the view gave no ref: then every scroll is saved, as before.
 * @param {(value: number) => void} save
 * @returns {() => void} The scroll handler.
 */
export function scrollSaver(container, getRoot, save) {
  return () => {
    if (getRoot != null) {
      const root = getRoot();
      if (root == null || !root.isConnected) {
        return;
      }
    }
    save(container.scrollTop);
  };
}

/**
 * Remember where the user was in a scrollable view and put them back there when they come back
 * to it, so opening a listing and returning does not throw them to the top of the list again.
 *
 * The position is restored only once per mount, and only after `ready` turns true: the content
 * has no height until the listings are in the DOM, and scrolling a short element silently clamps
 * to whatever fits.
 *
 * @param {string} key Identifies the view; separate views keep separate positions.
 * @param {boolean} ready Whether the content that gives the container its height is rendered.
 * @param {{current: HTMLElement|null}} [rootRef] The view's root element. Scrolls that happen after
 *   it left the page are not saved - see {@link scrollSaver}.
 * @returns {void}
 */
export function useScrollRestoration(key, ready, rootRef) {
  const restored = useRef(false);

  useEffect(() => {
    restored.current = false;
  }, [key]);

  useEffect(() => {
    const el = document.querySelector(SCROLL_CONTAINER_SELECTOR);
    if (el == null) {
      return;
    }
    const onScroll = scrollSaver(el, rootRef == null ? null : () => rootRef.current, (value) => writeSaved(key, value));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [key]);

  useEffect(() => {
    if (restored.current || !ready) {
      return;
    }
    const el = document.querySelector(SCROLL_CONTAINER_SELECTOR);
    if (el == null) {
      return;
    }
    restored.current = true;
    const target = readSaved(key);
    if (target <= 0) {
      return;
    }
    // One frame later: the freshly rendered rows are in the DOM but not yet laid out, so an
    // immediate assignment would be clamped to the old, shorter height.
    const raf = window.requestAnimationFrame(() => {
      el.scrollTop = target;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [key, ready]);
}
