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
    const ref = { current: root };
    const onScroll = scrollSaver(container, () => ref.current, (value) => saved.push(value));
    return { container, saved, onScroll, ref };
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

  it('keeps the last offset when React has already emptied the ref', () => {
    // What the browser really did: the clamp arrived after the unmount had set ref.current to null.
    const { container, saved, onScroll, ref } = setup({ isConnected: true });
    container.scrollTop = 3000;
    onScroll();

    ref.current = null;
    container.scrollTop = 0;
    onScroll();

    expect(saved).toEqual([3000]);
  });

  it('saves every scroll when the view gave no ref at all, as before', () => {
    const container = { scrollTop: 300 };
    const saved = [];
    scrollSaver(container, null, (value) => saved.push(value))();

    expect(saved).toEqual([300]);
  });
});
