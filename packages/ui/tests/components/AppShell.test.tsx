import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppShell, ShellSidebar } from '@/components/app-shell/AppShell';

/** The key and encoding Cloud stored the preference under before the shell owned it. */
const STORAGE_KEY = 'powersync-sidebar-behavior';

const renderShell = () =>
  render(
    <AppShell header={<div />} sidebar={<ShellSidebar>{null}</ShellSidebar>}>
      <main />
    </AppShell>
  );

const sidebarState = (container: HTMLElement) =>
  container.querySelector('[data-slot="sidebar"][data-state]')?.getAttribute('data-state');

const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')!;

describe('AppShell sidebar preference', () => {
  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', storage);
  });

  it('opens the sidebar by default', () => {
    const { container } = renderShell();

    expect(sidebarState(container)).toBe('expanded');
  });

  it('remembers a collapse across remounts', async () => {
    const user = userEvent.setup();
    const { container, unmount } = renderShell();

    await user.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
    expect(sidebarState(container)).toBe('collapsed');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify('closed'));

    unmount();
    const remounted = renderShell();

    expect(sidebarState(remounted.container)).toBe('collapsed');
  });

  it('reads a preference Cloud stored before', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify('closed'));

    const { container } = renderShell();

    expect(sidebarState(container)).toBe('collapsed');
  });

  it('works without storage', async () => {
    // Browsers that block site data throw on any access to `localStorage`.
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw new DOMException('Storage unavailable', 'SecurityError');
      }
    });
    const user = userEvent.setup();
    const { container } = renderShell();

    expect(sidebarState(container)).toBe('expanded');

    await user.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));

    expect(sidebarState(container)).toBe('collapsed');
  });

  it('leaves a controlled sidebar to its owner', async () => {
    const onSidebarOpenChange = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <AppShell
        header={<div />}
        sidebar={<ShellSidebar>{null}</ShellSidebar>}
        isSidebarOpen={false}
        onSidebarOpenChange={onSidebarOpenChange}>
        <main />
      </AppShell>
    );

    expect(sidebarState(container)).toBe('collapsed');

    await user.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));

    expect(onSidebarOpenChange).toHaveBeenCalledWith(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
