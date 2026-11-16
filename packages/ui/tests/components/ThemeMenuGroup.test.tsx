import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/shadcn/dropdown-menu';
import { ThemeMenuGroup } from '@/components/theme/ThemeMenuGroup';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { POWERSYNC_UI_THEME } from '@/lib/themes';

const openMenu = async () => {
  const user = userEvent.setup();
  render(
    <ThemeProvider>
      <DropdownMenu>
        <DropdownMenuTrigger>Profile</DropdownMenuTrigger>
        <DropdownMenuContent>
          <ThemeMenuGroup />
        </DropdownMenuContent>
      </DropdownMenu>
    </ThemeProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Profile' }));
  await screen.findByRole('menu');
  return user;
};

// The test environment has no localStorage, where ThemeProvider keeps the choice.
const createMemoryStorage = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value)
  };
};

beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('light', 'dark');
});

describe('ThemeMenuGroup', () => {
  it('marks the current theme', async () => {
    await openMenu();

    expect(screen.getByRole('menuitemradio', { name: 'System' })).toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'Dark' })).not.toBeChecked();
  });

  it('applies and remembers the chosen theme', async () => {
    const user = await openMenu();

    await user.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem(POWERSYNC_UI_THEME)).toBe('dark');
  });
});
