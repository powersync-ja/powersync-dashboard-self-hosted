import { cn } from '@/lib/utils';
import { useSynchronizedAnimation } from '@/hooks/useSynchronizedAnimation';

export interface ShimmeringLoader {
  className?: string;
  delayIndex?: number;
  animationDelay?: number;
}

export const ShimmeringLoader = ({ className, delayIndex = 0, animationDelay = 150 }: ShimmeringLoader) => {
  const ref = useSynchronizedAnimation<HTMLDivElement>('shimmer');

  return (
    <div
      ref={ref}
      className={cn('shimmering-loader rounded h-5', className)}
      style={{
        animationFillMode: 'backwards',
        animationDelay: `${delayIndex * animationDelay}ms`
      }}
    />
  );
};
