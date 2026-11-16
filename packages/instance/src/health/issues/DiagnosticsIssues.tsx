import { CardRowsSkeleton, EmptyData, ScrollArea } from '@powersync-dashboard/ui';
import type { ReactNode } from 'react';
import { useDiagnosticsView } from '../../diagnostics/diagnostics-query';
import type { DiagnosticsError, DiagnosticsSummary } from '../../diagnostics/diagnostics.types';
import { useSyncConfigFormat } from '../../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../../sync-config/terminology';
import { DiagnosticsErrorAlert } from '../DiagnosticsErrorAlert';
import { EmptyIssues } from './EmptyIssues';
import { InstanceUnreachable } from './InstanceUnreachable';
import { IssueCard } from './IssueCard';

/** One error reported by diagnostics, with where it came from so the app can link to it. */
export interface DiagnosticsIssue {
  source: 'deploying' | 'active' | 'connection';
  title: string;
  error: DiagnosticsError;
}

export interface DiagnosticsIssuesProps {
  /** Rendered beside each issue's title, e.g. a link to the app's logs. Omit for no action. */
  renderIssueAction?: (issue: DiagnosticsIssue) => ReactNode;
}

const listIssues = (summary: DiagnosticsSummary, term: string): DiagnosticsIssue[] => {
  const syncConfigIssues = (source: 'deploying' | 'active', label: string) => {
    const status = summary[source];
    if (!status) {
      return [];
    }
    const versionLabel = status.version ? ` v${status.version}` : '';
    const title = `${label} ${term}${versionLabel}: ${status.versionHash ?? ''}`;
    return status.errors.map((error) => ({ source, title, error }));
  };

  return [
    ...syncConfigIssues('deploying', 'Processing'),
    ...syncConfigIssues('active', 'Active'),
    ...summary.connection.errors.map((error) => ({
      source: 'connection' as const,
      title: 'Source Database Connection',
      error
    }))
  ];
};

/** The errors and warnings the instance's diagnostics report, newest deploy first. */
export function DiagnosticsIssues({ renderIssueAction }: DiagnosticsIssuesProps) {
  const syncConfigFormat = useSyncConfigFormat();
  const view = useDiagnosticsView();

  const renderContent = () => {
    switch (view.status) {
      case 'unavailable':
        return <EmptyData description={view.reason} />;
      case 'loading':
        return (
          <div data-testid="diagnostics-issues-loading">
            <CardRowsSkeleton rows={1} />
          </div>
        );
      case 'unreachable':
        return <InstanceUnreachable message={view.error.message} />;
      case 'error':
        return <DiagnosticsErrorAlert error={view.error} />;
      case 'ready': {
        const issues = listIssues(view.summary, syncConfigTerm(syncConfigFormat));
        if (issues.length === 0) {
          return <EmptyIssues />;
        }
        return issues.map((issue, index) => (
          <IssueCard
            key={`${issue.source}-error-${issue.error.ts}-${issue.error.message}-${index}`} // eslint-disable-line @eslint-react/no-array-index-key
            title={issue.title}
            error={issue.error}
            action={renderIssueAction?.(issue)}
          />
        ));
      }
    }
  };

  return (
    <ScrollArea viewportClassName="scroll-fade w-full h-auto max-h-72">
      <div className="flex flex-col gap-2 pr-2.5">{renderContent()}</div>
    </ScrollArea>
  );
}
