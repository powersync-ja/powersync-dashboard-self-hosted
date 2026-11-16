import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/shadcn/empty';

export interface EmptyDataProps {
  /** Says when data will appear, in sentence case */
  description?: string;
}

/** Empty state for a tile or section that has no data to show yet. */
export const EmptyData = ({ description }: EmptyDataProps) => {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>No data available</EmptyTitle>
        {description && (
          <EmptyDescription className="text-sm text-secondary-foreground">{description}</EmptyDescription>
        )}
      </EmptyHeader>
    </Empty>
  );
};
