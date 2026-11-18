/**
 * @fileoverview The numbered badge that ties the two parts of the Write Path to the steps that set them up
 * @module write-path/StepNumber
 */

interface StepNumberProps {
  number: number;
}

/**
 * The intro lists the two parts with the same badges the step cards carry, so 1 and 2 read as one
 * thread. Dashed and hatched like the "up to you" parts of the Write Path diagram: each badge marks
 * something the person builds.
 *
 * The tone matches the diagram's rust orange. In the light theme it is the warning and destructive
 * tokens mixed and darkened 20%, since amber alone is too light on white; the dark theme keeps
 * plain warning, which reads well on the dark surface.
 */
export function StepNumber({ number }: StepNumberProps) {
  return (
    <span
      aria-hidden="true"
      className="flex size-6 shrink-0 items-center justify-center rounded-md border border-dashed border-(--step-tone) bg-[repeating-linear-gradient(135deg,color-mix(in_oklch,var(--step-tone)_22%,transparent)_0_1.5px,transparent_1.5px_5px)] text-xs font-semibold text-(--step-tone) tabular-nums [--step-tone:color-mix(in_oklch,color-mix(in_oklch,var(--color-warning),var(--color-destructive))_80%,black)] dark:[--step-tone:var(--color-warning)]">
      {number}
    </span>
  );
}
