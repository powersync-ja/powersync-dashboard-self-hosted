import { Badge } from './shadcn/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from './shadcn/tooltip';
import { cn } from '@/lib/utils';

/** How one status reads: the badge label, its colors, and the explanation shown on hover. */
export interface StatusBadgeConfig {
  label: string;
  description: string;
  className: string;
}

/** A status as a badge that explains itself on hover. Map each status to a config and render the matching one. */
export function StatusBadge({ label, description, className }: StatusBadgeConfig) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge className={cn('cursor-default', className)}>{label}</Badge>
      </TooltipTrigger>
      <TooltipContent>{description}</TooltipContent>
    </Tooltip>
  );
}
