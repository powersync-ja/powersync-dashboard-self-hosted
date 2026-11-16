import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@powersync-dashboard/ui';
import { Hourglass } from 'lucide-react';

interface InstanceUnreachableProps {
  /** The adapter's explanation, e.g. that a deployment is in progress */
  message: string;
}

/** Shown while the instance is not answering, which is expected to pass, so it is not an error. */
export function InstanceUnreachable({ message }: InstanceUnreachableProps) {
  return (
    <Empty className="p-0 md:p-0">
      <EmptyHeader className="max-w-full">
        <EmptyMedia variant="icon">
          <Hourglass className="text-foreground-lighter" />
        </EmptyMedia>
        <EmptyTitle>Waiting for the Instance</EmptyTitle>
        <EmptyDescription>{message}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
