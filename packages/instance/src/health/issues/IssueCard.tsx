import { Badge, Card, CardContent, CardHeader, CardTitle, cn } from '@powersync-dashboard/ui';
import type { ReactNode } from 'react';
import type { DiagnosticsError } from '../../diagnostics/diagnostics.types';

const getIssueEntryStyles = (level: DiagnosticsError['level']) =>
  level === 'fatal' ? 'bg-destructive text-destructive-foreground' : 'bg-warning text-warning-foreground';

export interface IssueCardProps {
  title: string;
  error: DiagnosticsError;
  /** Rendered beside the title, e.g. a link to the app's logs */
  action?: ReactNode;
}

export function IssueCard({ title, error, action }: IssueCardProps) {
  return (
    <Card density="compact">
      <CardHeader>
        <div className={'flex flex-row justify-between'}>
          <CardTitle className="text-md font-medium" data-testid="issue-title">
            {title}
          </CardTitle>
          {action}
        </div>
      </CardHeader>
      <CardContent>
        <div className={`flex flex-row gap-2 items-start py-0.5`}>
          <Badge className={cn('uppercase w-20', getIssueEntryStyles(error.level))}>{error.level}</Badge>
          <div>{error.message}</div>
        </div>
      </CardContent>
    </Card>
  );
}
