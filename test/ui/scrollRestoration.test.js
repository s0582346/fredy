/*
 * Copyright (c) 2026 by Christian Kellner.
 * Licensed under Apache-2.0 with Commons Clause and Attribution/Naming Clause
 */

import { describe, it, expect } from 'vitest';
import { scrollSaver } from '../../ui/src/hooks/useScrollRestoration.js';

/**
 * Coming back from a listing has to land where the user left the list. Opening the listing clamps
 * the shared scroll container to near the top before the list's listener is taken off, and saving
 * that clamp is what sent every return to the top.
 */
describe('scrollSaver', () => {
  const setup = (root) => {
    const container = { scrollTop: 0 };
    const saved = [];
    const onScroll = scrollSaver(container, () => root, (value) => saved.push(value));
    return { container, saved, onScroll };
  };

  it('saves the offset while the view is on the page', () => {
    const { container, saved, onScroll } = setup({ isConnected: true });
    container.scrollTop = 2400;
    onScroll();

    expect(saved).toEqual([2400]);
  });

  it('keeps the last offset when the view has left the page and the container is clamped', () => {
    const root = { isConnected: true };
    const { container, saved, onScroll } = setup(root);
    container.scrollTop = 2400;
    onScroll();

    // The listing opened: the list is gone from the DOM, the detail page's loading state is short.
    root.isConnected = false;
    container.scrollTop = 0;
    onScroll();

    expect(saved).toEqual([2400]);
  });

  it('saves every scroll when the view gave no root, as before', () => {
    const { container, saved, onScroll } = setup(null);
    container.scrollTop = 300;
    onScroll();

    expect(saved).toEqual([300]);
  });
});
