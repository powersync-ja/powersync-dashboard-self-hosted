"use client"

/**
 * Changelog: local changes to the shadcn registry version of this component.
 * Compare with upstream via `shadcn add scroll-area --diff`.
 *
 * - Added `viewportRef` for imperative access to the scroll container. `ref`
 *   still lands on the Root, as upstream.
 * - Added `viewportClassName` so classes can target the scroll container itself
 *   (e.g. `scroll-fade`, which needs `animation-timeline: scroll(self y)`).
 * - `onScroll` / `onWheel` are routed to the Viewport rather than the Root,
 *   since the Viewport is the element that actually scrolls.
 */

import * as React from "react"
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area"

import { cn } from "@/lib/utils"

interface ScrollAreaProps extends React.ComponentProps<typeof ScrollAreaPrimitive.Root> {
  onScroll?: (event: React.UIEvent<HTMLDivElement>) => void
  onWheel?: (event: React.WheelEvent<HTMLDivElement>) => void
  viewportRef?: React.Ref<HTMLDivElement>
  /**
   * Classes applied to the scrolling viewport rather than the root. Use this for
   * anything that has to target the scroll container itself, e.g. `scroll-fade`.
   */
  viewportClassName?: string
}

function ScrollArea({
  className,
  viewportClassName,
  children,
  onScroll,
  onWheel,
  viewportRef,
  ...props
}: ScrollAreaProps) {
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={cn("relative", className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        ref={viewportRef}
        data-slot="scroll-area-viewport"
        className={cn(
          "size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1",
          viewportClassName
        )}
        onScroll={onScroll}
        onWheel={onWheel}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar />
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  )
}

function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: React.ComponentProps<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>) {
  return (
    <ScrollAreaPrimitive.ScrollAreaScrollbar
      data-slot="scroll-area-scrollbar"
      orientation={orientation}
      className={cn(
        "flex touch-none p-px transition-colors select-none",
        orientation === "vertical" &&
          "h-full w-2.5 border-l border-l-transparent",
        orientation === "horizontal" &&
          "h-2.5 flex-col border-t border-t-transparent",
        className
      )}
      {...props}
    >
      <ScrollAreaPrimitive.ScrollAreaThumb
        data-slot="scroll-area-thumb"
        className="relative flex-1 rounded-full bg-border"
      />
    </ScrollAreaPrimitive.ScrollAreaScrollbar>
  )
}

export { ScrollArea, ScrollBar }
