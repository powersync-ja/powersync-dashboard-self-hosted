import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { InfoTooltip } from '@/components/InfoTooltip';
import { TooltipProvider } from '@/components/shadcn/tooltip';

describe('InfoTooltip', () => {
  it('renders a labelled icon button that reveals its content on hover', async () => {
    render(
      <TooltipProvider>
        <InfoTooltip label="About Example">Extra context</InfoTooltip>
      </TooltipProvider>
    );

    const trigger = screen.getByRole('button', { name: 'About Example' });
    expect(trigger).toHaveAttribute('type', 'button');

    await userEvent.hover(trigger);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Extra context');
  });

  it('falls back to a generic accessible name', () => {
    render(
      <TooltipProvider>
        <InfoTooltip>Extra context</InfoTooltip>
      </TooltipProvider>
    );

    expect(screen.getByRole('button', { name: 'More information' })).toBeInTheDocument();
  });
});
