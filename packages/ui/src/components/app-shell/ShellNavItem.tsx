/**
 * @fileoverview A sidebar link for the shared shell, independent of any router
 * @module components/app-shell/ShellNavItem
 *
 * Each app makes it a router link, e.g. with TanStack Router's `createLink(ShellNavItem)`.
 */

import type * as React from 'react';
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from '@/components/shadcn/sidebar';

export interface ShellNavItemProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  /** In Title Case */
  title: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  /** Forces the active state; otherwise it follows the router's `data-status="active"` */
  isActive?: boolean;
  isDisabled?: boolean;
  'data-status'?: string;
  ref?: React.Ref<HTMLAnchorElement>;
}

/** A link with an icon, whose title becomes a tooltip while the sidebar is collapsed to icons. */
export function ShellNavItem({ title, icon: Icon, isActive, isDisabled, ref, ...anchorProps }: ShellNavItemProps) {
  const { open } = useSidebar();
  const isCurrent = isActive || anchorProps['data-status'] === 'active';
  const tooltip = open ? undefined : title;

  return (
    <SidebarMenuItem>
      {isDisabled ? (
        <SidebarMenuButton disabled aria-disabled isActive={isCurrent} tooltip={tooltip}>
          <Icon />
          <span>{title}</span>
        </SidebarMenuButton>
      ) : (
        <SidebarMenuButton asChild isActive={isCurrent} tooltip={tooltip}>
          <a ref={ref} {...anchorProps}>
            <Icon />
            <span>{title}</span>
          </a>
        </SidebarMenuButton>
      )}
    </SidebarMenuItem>
  );
}
