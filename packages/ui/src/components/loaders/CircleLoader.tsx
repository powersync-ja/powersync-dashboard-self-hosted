import { Spinner } from '@/components/shadcn/spinner';

export const CircleLoader = () => {
  return (
    <div className="flex justify-center items-center h-full">
      <Spinner className="size-14" />
    </div>
  );
};
