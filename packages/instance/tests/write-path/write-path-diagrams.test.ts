import '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { preloadWritePathDiagrams } from '../../src';

const preloadLinks = () =>
  [...document.head.querySelectorAll<HTMLLinkElement>('link[rel=preload][as=image]')].map((link) => ({
    href: link.getAttribute('href'),
    fetchPriority: link.getAttribute('fetchpriority')
  }));

describe('preloadWritePathDiagrams', () => {
  // React remembers what it preloaded for the document, so this is one test: a second could not start clean.
  it('preloads the overview at high priority and the Write Backend diagrams at low, once each', () => {
    preloadWritePathDiagrams();
    preloadWritePathDiagrams();

    const links = preloadLinks();
    expect(links, 'one link per diagram, however often a route preloads').toHaveLength(3);
    expect(links.find((link) => link.href?.includes('write-path-overview'))?.fetchPriority).toBe('high');
    expect(links.filter((link) => link.fetchPriority === 'low')).toHaveLength(2);
  });
});
