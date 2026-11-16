import { ShimmeringLoader } from '@/components/loaders/ShimmeringLoader';
import { cn } from '@/lib/utils';

export const GenericSkeletonLoader = ({ className }: { className?: string }) => (
  <div className={cn('space-y-2', className)}>
    <ShimmeringLoader />
    <ShimmeringLoader className="w-3/4" delayIndex={1} />
    <ShimmeringLoader className="w-1/2" delayIndex={2} />
  </div>
);
