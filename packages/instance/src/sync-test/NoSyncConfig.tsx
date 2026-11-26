import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from '@powersync-dashboard/ui';
import { Waypoints } from 'lucide-react';
import type { ReactElement } from 'react';

interface NoSyncConfigProps {
  syncStreamsOrRules: string;
  children: ReactElement;
}

export function NoSyncConfig({ syncStreamsOrRules, children }: NoSyncConfigProps) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Waypoints />
        </EmptyMedia>
        <EmptyTitle>Nothing to Sync Yet</EmptyTitle>
        <EmptyDescription>
          {syncStreamsOrRules} are not configured for this instance, so a client would receive no data.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" asChild>
          {children}
        </Button>
      </EmptyContent>
    </Empty>
  );
}
