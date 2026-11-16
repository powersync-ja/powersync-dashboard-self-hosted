/**
 * @fileoverview The header's help menu for the shared shell
 * @module components/app-shell/ShellHelpMenu
 *
 * Both apps link the same PowerSync resources; each picks the links it shows and may add its own
 * items, such as a support dialog, above them.
 */

import { Fragment, type ComponentType, type ReactNode } from 'react';
import { BookOpen, CircleHelp, ExternalLink, Lightbulb, Newspaper, Package } from 'lucide-react';
import { FaDiscord, FaGithub } from 'react-icons/fa';
import { Button } from '@/components/shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/shadcn/dropdown-menu';

export interface HelpLink {
  /** In Title Case */
  label: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
}

/** The PowerSync resources that apply wherever the dashboard runs */
export const POWERSYNC_HELP_LINKS = {
  documentation: { label: 'Documentation', url: 'https://docs.powersync.com', icon: BookOpen },
  community: { label: 'Community', url: 'https://discord.gg/powersync', icon: FaDiscord },
  github: { label: 'GitHub', url: 'https://github.com/powersync-ja', icon: FaGithub },
  releases: { label: 'Releases', url: 'https://releases.powersync.com/', icon: Package },
  blog: { label: 'Blog', url: 'https://www.powersync.com/blog', icon: Newspaper },
  feedback: {
    label: 'Give Feedback',
    url: 'https://roadmap.powersync.com/tabs/5-roadmap/submit-idea',
    icon: Lightbulb
  }
} satisfies Record<string, HelpLink>;

interface ShellHelpMenuProps {
  /** The links, in groups split by a separator */
  linkGroups: HelpLink[][];
  /** Called when a link opens, e.g. for analytics */
  onLinkSelect?: (link: HelpLink) => void;
  /** The app's own items, above the links */
  children?: ReactNode;
}

/** A `?` button opening help links, each in a new tab. */
export function ShellHelpMenu({ linkGroups, onLinkSelect, children }: ShellHelpMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="focus-visible:shadow-none focus-visible:ring-0"
          aria-label="Help and resources">
          <CircleHelp className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {children}
        {linkGroups.map((links, groupIndex) => (
          <Fragment key={links[0]?.label ?? groupIndex}>
            {groupIndex > 0 && <DropdownMenuSeparator />}
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <DropdownMenuItem key={link.label} asChild className="cursor-pointer">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onLinkSelect?.(link)}
                    className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Icon className="size-4" />
                      {link.label}
                    </span>
                    <ExternalLink className="size-4" />
                  </a>
                </DropdownMenuItem>
              );
            })}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
