import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { MemoryStorage } from './lib/memory-storage';

// Monaco needs a real browser; pages get a textarea in its place.
vi.mock('@powersync-dashboard/ui/monaco', () => import('./lib/monaco-mock'));

// Newer Node versions define their own `localStorage`, empty without a file, which hides jsdom's.
Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true });

afterEach(() => {
  cleanup();
  globalThis.localStorage.clear();
});

// Radix primitives (ScrollArea, Tooltip) observe their size. They construct it with `new`, so the
// implementation is a class.
globalThis.ResizeObserver = vi.fn(
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

// The theme and the sidebar's mobile breakpoint read media queries.
Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn()
  })
});

// The router restores scroll position on navigation.
window.scrollTo = vi.fn();

// Radix Select scrolls to and captures the pointer on its items, which jsdom doesn't implement.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();
