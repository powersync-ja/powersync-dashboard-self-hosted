import { Card, CardContent } from '@/components/shadcn/card';
import { ShimmeringLoader } from '@/components/loaders/ShimmeringLoader';
import { cn } from '@/lib/utils';

export interface ShimmeringCardProps {
  className?: string;
  contentClassName?: string;
  shimmerClassName?: string;
}

export const ShimmeringCard = ({ className, contentClassName, shimmerClassName }: ShimmeringCardProps) => {
  return (
    <Card className={className}>
      <CardContent className={cn('space-y-2', contentClassName)}>
        <ShimmeringLoader className={cn('w-1/6', shimmerClassName)} />
        <ShimmeringLoader className={cn('w-1/3', shimmerClassName)} delayIndex={1} />
        <ShimmeringLoader className={cn('w-1/2', shimmerClassName)} delayIndex={2} />
      </CardContent>
    </Card>
  );
};
