import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  // Features remember per-browser choices, such as the client SDK language; each test starts clean.
  localStorage.clear();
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

// jsdom lacks queryCommandSupported and matchMedia, which monaco-editor calls when it is imported.
document.queryCommandSupported = () => false;
window.matchMedia = vi.fn().mockImplementation((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn()
}));

// Radix Select scrolls to and captures the pointer on its items, which jsdom doesn't implement.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();
