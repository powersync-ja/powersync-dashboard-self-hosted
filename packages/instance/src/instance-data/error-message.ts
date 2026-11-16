/**
 * @fileoverview The message to show for a failed request
 * @module instance-data/error-message
 */

/** Adapters reject with messages safe to show; an empty or missing one falls back to `fallback`. */
export const errorMessageOr = (error: unknown, fallback: string) =>
  error instanceof Error && error.message.trim() ? error.message : fallback;
