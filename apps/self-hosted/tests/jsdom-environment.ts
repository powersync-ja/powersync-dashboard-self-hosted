/**
 * jsdom, keeping Node's `AbortController` and `AbortSignal`. jsdom replaces them with its own,
 * whose signals Node's `fetch` rejects, so a query's abort signal would fail every request.
 */
import type { Environment } from 'vitest/environments';
import { builtinEnvironments } from 'vitest/environments';

export default {
  name: 'jsdom-with-node-fetch',
  transformMode: 'web',
  async setup(global, options) {
    const { AbortController, AbortSignal } = global as typeof globalThis;
    const environment = await builtinEnvironments.jsdom.setup(global, options);
    Object.assign(global, { AbortController, AbortSignal });
    return environment;
  }
} satisfies Environment;
