import { Badge, POWERSYNC_HELP_LINKS, ShellHeader, ShellHelpMenu, type HelpLink } from '@powersync-dashboard/ui';
import { Link } from '@tanstack/react-router';
import { clientHost } from '~/config/runtime-config';
import { useSelfHostedServices } from '~/service/SelfHostedServices';
import { ConnectionIndicator } from './ConnectionIndicator';
import { PreferencesDropdown } from './PreferencesDropdown';
import { SkippedVersionCheckBadge } from './SkippedVersionCheckBadge';
import { VersionsMenuItem } from './VersionsMenuItem';

const { documentation, community, github, releases, blog, feedback } = POWERSYNC_HELP_LINKS;

/** PowerSync Cloud's status page and support tickets don't apply to a self-hosted Service. */
const HELP_LINK_GROUPS: HelpLink[][] = [
  [documentation, community, github],
  [releases, blog, feedback]
];

/** The host clients connect to names the instance; the dashboard knows no other name for it. */
const describeInstance = (clientUrl: string) => clientHost(clientUrl) || 'PowerSync Service';

/** Logo and the one instance, then help and preferences. No organizations, projects or signed-in user. */
export function SelfHostedHeader() {
  const { clientUrl } = useSelfHostedServices();

  return (
    <ShellHeader className="justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <Link to="/instance/health" className="shrink-0">
          <img src="/logo.png" alt="PowerSync Dashboard" className="size-8 rounded-[20%]" />
        </Link>
        <div className="flex min-w-0 items-center gap-1">
          <span className="truncate px-2 py-1 text-sm font-medium text-foreground">{describeInstance(clientUrl)}</span>
          {/* On a phone the header keeps its room for the connection state and any version warning. */}
          <Badge variant="secondary" className="hidden sm:inline-flex">
            Self-hosted
          </Badge>
          <ConnectionIndicator />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        <SkippedVersionCheckBadge />
        <ShellHelpMenu linkGroups={HELP_LINK_GROUPS}>
          <VersionsMenuItem />
        </ShellHelpMenu>
        <PreferencesDropdown />
      </div>
    </ShellHeader>
  );
}
