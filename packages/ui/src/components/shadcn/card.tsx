import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

/**
 * The card spacing scale. `default` suits a card that holds a section of content, `compact` a row
 * repeated in a list, and `flush` a card acting as a bare frame around something that brings its
 * own padding. The horizontal padding is a CSS variable that the header, content and footer read,
 * so a card sets its spacing in one place while a slot can still override it with an ordinary
 * utility such as `p-5`. A variant class on the slots would beat that override on specificity.
 */
const cardVariants = cva('flex flex-col rounded-xl border bg-card text-card-foreground shadow-sm', {
  variants: {
    density: {
      default: 'gap-6 py-6 [--card-px:--spacing(6)]',
      compact: 'gap-2 py-4 [--card-px:--spacing(4)]',
      flush: 'gap-0 py-0 [--card-px:0px]'
    }
  },
  defaultVariants: {
    density: 'default'
  }
});

function Card({ className, density, ...props }: React.ComponentProps<'div'> & VariantProps<typeof cardVariants>) {
  return <div data-slot="card" className={cn(cardVariants({ density, className }))} {...props} />;
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        '@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-(--card-px) has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6',
        className
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-title" className={cn('leading-none font-semibold', className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-description" className={cn('text-sm text-muted-foreground', className)} {...props} />;
}

function CardAction({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('px-(--card-px)', className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('flex items-center px-(--card-px) [.border-t]:pt-6', className)}
      {...props}
    />
  );
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent };
