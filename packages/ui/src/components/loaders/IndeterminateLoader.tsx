import { cn } from '@/lib/utils';

export const IndeterminateLoader = ({ height = 'h-1', bgColor = 'bg-popover' }) => {
  return (
    <div className={cn('w-full overflow-hidden relative rounded-full', height, bgColor)}>
      <div className={cn('absolute animate-loader-animation', height)} />
    </div>
  );
};
