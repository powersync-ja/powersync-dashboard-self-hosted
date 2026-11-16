import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '@powersync-dashboard/ui';
import { CircleCheck } from 'lucide-react';

export const EmptyIssues = () => {
  return (
    <Empty className="p-0 md:p-0">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CircleCheck className="text-green-500" />
        </EmptyMedia>
        <EmptyTitle>All clear! No issues to address.</EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
};
