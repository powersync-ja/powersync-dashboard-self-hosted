import { formatServiceVersion } from '@powersync-dashboard/instance';
import { Badge, Tooltip, TooltipContent, TooltipTrigger } from '@powersync-dashboard/ui';
import { TriangleAlert } from 'lucide-react';
import { useServiceConnection } from '~/service/ServiceConnection';

/** Shown in the header while the operator runs the dashboard below the Minimum Service Version. */
export function SkippedVersionCheckBadge() {
  const { compatibility, isVersionCheckSkipped } = useServiceConnection();
  if (!isVersionCheckSkipped || compatibility.status !== 'unsupported') {
    return null;
  }
  const { minimumVersion, detectedVersion } = compatibility;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          tabIndex={0}
          aria-label="Unsupported Service Version"
          variant="outline"
          className="cursor-default border-warning [&>svg]:text-warning">
          <TriangleAlert />
          {/* The header has no room for the label on a phone; the icon and tooltip remain. */}
          <span className="hidden sm:inline">Unsupported Service Version</span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs">
        This dashboard needs PowerSync Service {formatServiceVersion(minimumVersion)} or later, and{' '}
        {detectedVersion
          ? `the Service reports ${formatServiceVersion(detectedVersion)}.`
          : 'the Service doesn’t report its version.'}{' '}
        It runs anyway because <span className="font-mono">POWERSYNC_SKIP_SERVICE_VERSION_CHECK</span> is set, so some
        features may not work.
      </TooltipContent>
    </Tooltip>
  );
}
