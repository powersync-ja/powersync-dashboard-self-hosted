/**
 * `(min-width: ...)` media queries matching Tailwind's default breakpoints.
 * Pair with a `useMediaQuery` hook to branch layout in JS, e.g.
 * `useMediaQuery(MediaQueries.XL)`.
 */
export enum MediaQueries {
  SM = '(min-width: 640px)',
  MD = '(min-width: 768px)',
  LG = '(min-width: 1024px)',
  XL = '(min-width: 1280px)',
  XXL = '(min-width: 1536px)'
}
