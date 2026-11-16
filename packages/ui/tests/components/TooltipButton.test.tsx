import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import type { ReactElement } from 'react';

import { TooltipButton, type TooltipButtonProps } from '@/components/TooltipButton';
import { TooltipProvider } from '@/components/shadcn/tooltip';

/**
 * Renders a TooltipButton inside the required TooltipProvider.
 */
function renderTooltipButton(props: Partial<TooltipButtonProps> = {}, children = 'Save'): ReturnType<typeof render> {
  const element: ReactElement = (
    <TooltipProvider>
      <TooltipButton tooltip={<p>Helpful hint</p>} {...props}>
        {children}
      </TooltipButton>
    </TooltipProvider>
  );
  return render(element);
}

/**
 * Test suite for the TooltipButton component.
 *
 * Verifies that the tooltip opens on hover for both enabled and disabled
 * buttons (the disabled case is the reason this component exists — natively
 * disabled buttons receive no pointer events, so they are wrapped in a
 * focusable span that acts as the tooltip trigger), plus click handling,
 * loading state, and prop forwarding.
 */
describe('TooltipButton', () => {
  describe('Enabled state', () => {
    /**
     * The button itself is the tooltip trigger when enabled (no span wrapper).
     */
    it('should use the button as the tooltip trigger when enabled', () => {
      renderTooltipButton();

      const button = screen.getByRole('button', { name: 'Save' });
      expect(button).toHaveAttribute('data-slot', 'tooltip-trigger');
      expect(button.parentElement).not.toHaveAttribute('tabindex');
    });

    /**
     * Hovering the enabled button shows the tooltip content.
     */
    it('should show the tooltip on hover when enabled', async () => {
      const user = userEvent.setup();
      renderTooltipButton();

      await user.hover(screen.getByRole('button', { name: 'Save' }));

      expect(await screen.findByRole('tooltip')).toHaveTextContent('Helpful hint');
    });

    /**
     * Fires onClick when the button is clicked.
     */
    it('should call onClick when clicked', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();
      renderTooltipButton({ onClick: handleClick });

      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(handleClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('Disabled state', () => {
    /**
     * The disabled button is wrapped in a focusable span that becomes the
     * tooltip trigger, per the official shadcn/ui disabled-button pattern.
     */
    it('should wrap the disabled button in a focusable span trigger', () => {
      renderTooltipButton({ disabled: true });

      const button = screen.getByRole('button', { name: 'Save' });
      expect(button).toBeDisabled();

      const wrapper = button.parentElement;
      expect(wrapper?.tagName).toBe('SPAN');
      expect(wrapper).toHaveAttribute('data-slot', 'tooltip-trigger');
      expect(wrapper).toHaveAttribute('tabindex', '0');
    });

    /**
     * Hovering the disabled button still shows the tooltip.
     */
    it('should show the tooltip on hover when disabled', async () => {
      const user = userEvent.setup();
      renderTooltipButton({ disabled: true });

      const wrapper = screen.getByRole('button', { name: 'Save' }).parentElement;
      await user.hover(wrapper as Element);

      expect(await screen.findByRole('tooltip')).toHaveTextContent('Helpful hint');
    });

    /**
     * Does not fire onClick while disabled.
     */
    it('should not call onClick when disabled', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();
      renderTooltipButton({ disabled: true, onClick: handleClick });

      await user.click(screen.getByRole('button', { name: 'Save' }));

      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe('Loading state', () => {
    /**
     * A loading button is disabled and wrapped in the span trigger, and shows
     * its loadingText.
     */
    it('should treat loading as disabled and show loadingText', () => {
      renderTooltipButton({ loading: true, loadingText: 'Saving...' });

      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
      expect(button).toHaveTextContent('Saving...');
      expect(button.parentElement?.tagName).toBe('SPAN');
      expect(button.parentElement).toHaveAttribute('data-slot', 'tooltip-trigger');
    });
  });

  describe('Empty tooltip', () => {
    /**
     * Renders just the button, without any tooltip trigger wiring, when the
     * tooltip content is empty (supports conditional tooltips at call sites).
     */
    it('should render a bare button when tooltip is null', () => {
      renderTooltipButton({ tooltip: null, disabled: true });

      const button = screen.getByRole('button', { name: 'Save' });
      expect(button).not.toHaveAttribute('data-slot', 'tooltip-trigger');
      expect(button.parentElement?.tagName).not.toBe('SPAN');
    });
  });

  describe('Prop forwarding', () => {
    /**
     * Forwards variant and size props to the underlying Button.
     */
    it('should forward variant and size props', () => {
      renderTooltipButton({ variant: 'outline', size: 'sm' });

      const button = screen.getByRole('button', { name: 'Save' });
      expect(button).toHaveAttribute('data-variant', 'outline');
      expect(button).toHaveAttribute('data-size', 'sm');
    });
  });
});
