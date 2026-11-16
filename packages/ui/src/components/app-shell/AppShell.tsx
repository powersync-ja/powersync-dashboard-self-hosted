/**
 * @fileoverview The dashboard frame both apps share: a header bar over a collapsible sidebar
 * @module components/app-shell/AppShell
 *
 * Each app fills the header and the sidebar with its own content; the frame, its sizes and its
 * collapse behaviour stay the same in both, and so does the remembered open or collapsed sidebar.
 */

import { useState, type ReactNode } from 'react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger
} from '@/components/shadcn/sidebar';
import { cn } from '@/lib/utils';

/**
 * Where the browser keeps the sidebar's open state, as JSON `'open'` or `'closed'`. Cloud stored it
 * under this key before the shell owned it, so keep both the key and the encoding to keep existing
 * users' choice.
 */
const SIDEBAR_STORAGE_KEY = 'powersync-sidebar-behavior';
const CLOSED = JSON.stringify('closed');

const readIsSidebarOpen = () => {
  try {
    return globalThis.localStorage.getItem(SIDEBAR_STORAGE_KEY) !== CLOSED;
  } catch {
    return true;
  }
};

const rememberIsSidebarOpen = (isOpen: boolean) => {
  try {
    globalThis.localStorage.setItem(SIDEBAR_STORAGE_KEY, JSON.stringify(isOpen ? 'open' : 'closed'));
  } catch {
    // Storage unavailable: the choice lasts until the page is reloaded.
  }
};

/** Whether the sidebar is open, remembered in this browser where storage allows. Open by default. */
function useRememberedSidebarOpen() {
  const [isOpen, setIsOpen] = useState(readIsSidebarOpen);

  const setOpen = (nextIsOpen: boolean) => {
    setIsOpen(nextIsOpen);
    rememberIsSidebarOpen(nextIsOpen);
  };

  return [isOpen, setOpen] as const;
}

interface AppShellProps {
  /** The header bar, usually a `ShellHeader` */
  header: ReactNode;
  /** The sidebar, usually a `ShellSidebar` */
  sidebar: ReactNode;
  /** Controls the sidebar from outside; left out, the shell remembers it in this browser */
  isSidebarOpen?: boolean;
  onSidebarOpenChange?: (isOpen: boolean) => void;
  /** Extra classes for the content area, e.g. to make room for a bottom banner */
  contentClassName?: string;
  children: ReactNode;
}

/** A fixed header over a collapsible icon sidebar and the page content beside it. */
export function AppShell({
  header,
  sidebar,
  isSidebarOpen,
  onSidebarOpenChange,
  contentClassName,
  children
}: AppShellProps) {
  const [isRememberedOpen, setRememberedOpen] = useRememberedSidebarOpen();
  const isControlled = isSidebarOpen !== undefined;

  return (
    <SidebarProvider
      open={isControlled ? isSidebarOpen : isRememberedOpen}
      onOpenChange={isControlled ? onSidebarOpenChange : setRememberedOpen}>
      <div className="flex h-screen w-screen flex-col">
        <div className="shrink-0">{header}</div>
        <div className="flex w-full flex-1">
          {sidebar}
          {/* min-w-0 lets the content shrink back when the sidebar reopens; fixed-width children such as Monaco otherwise pin it wide. */}
          <SidebarInset
            className={cn(
              'group/content min-w-0 md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-0',
              contentClassName
            )}>
            {children}
          </SidebarInset>
        </div>
      </div>
    </SidebarProvider>
  );
}

interface ShellHeaderProps {
  /** Classes for the inner row, e.g. `justify-between` to split the content into groups */
  className?: string;
  children: ReactNode;
}

/** The full-width header bar, `--header-height` tall. The app lays out what goes in it. */
export function ShellHeader({ className, children }: ShellHeaderProps) {
  return (
    <header className="bg-background fixed top-0 z-50 flex w-full items-center border-b">
      <div className={cn('flex h-(--header-height) w-full items-center px-4', className)}>{children}</div>
    </header>
  );
}

interface ShellSidebarProps {
  /** The app's navigation, as `SidebarGroup`s of `ShellNavItem`s */
  children: ReactNode;
}

/** The collapsible icon sidebar below the header, with the collapse trigger in its footer. */
export function ShellSidebar({ children }: ShellSidebarProps) {
  return (
    <Sidebar
      className="border-r top-(--header-height) h-[calc(100svh-var(--header-height))] select-none bg-sidebar"
      variant="inset"
      collapsible={'icon'}>
      <SidebarContent>{children}</SidebarContent>
      <SidebarFooter>
        <SidebarGroup className="p-0">
          <SidebarTrigger />
        </SidebarGroup>
      </SidebarFooter>
    </Sidebar>
  );
}
