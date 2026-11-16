import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { POWERSYNC_HELP_LINKS, ShellHelpMenu } from '@/components/app-shell/ShellHelpMenu';
import { DropdownMenuItem } from '@/components/shadcn/dropdown-menu';

const { documentation, github, blog } = POWERSYNC_HELP_LINKS;

const openMenu = async (ui: React.ReactElement) => {
  const user = userEvent.setup();
  render(ui);
  await user.click(screen.getByRole('button', { name: 'Help and resources' }));
  return { user, menu: within(await screen.findByRole('menu')) };
};

describe('ShellHelpMenu', () => {
  it('opens each link in a new tab', async () => {
    const { menu } = await openMenu(<ShellHelpMenu linkGroups={[[documentation, github]]} />);

    const link = menu.getByRole('menuitem', { name: 'Documentation' });
    expect(link).toHaveAttribute('href', documentation.url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(menu.getAllByRole('menuitem')).toHaveLength(2);
  });

  it('separates the link groups', async () => {
    const { menu } = await openMenu(<ShellHelpMenu linkGroups={[[documentation], [github], [blog]]} />);

    expect(menu.getAllByRole('separator')).toHaveLength(2);
  });

  it('reports the link that opened', async () => {
    const onLinkSelect = vi.fn();
    const { user, menu } = await openMenu(<ShellHelpMenu linkGroups={[[github]]} onLinkSelect={onLinkSelect} />);

    await user.click(menu.getByRole('menuitem', { name: 'GitHub' }));

    expect(onLinkSelect).toHaveBeenCalledWith(github);
  });

  it('puts the app’s own items above the links', async () => {
    const { menu } = await openMenu(
      <ShellHelpMenu linkGroups={[[documentation]]}>
        <DropdownMenuItem>Email Support</DropdownMenuItem>
      </ShellHelpMenu>
    );

    expect(menu.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Email Support', 'Documentation']);
  });
});
