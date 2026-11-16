import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { Save } from 'lucide-react';

import { LoadingButton } from '@/components/LoadingButton';

/**
 * Test suite for the LoadingButton component.
 *
 * Verifies loading state behavior, disabled logic, click handling,
 * and that the loading spinner and text render correctly.
 */
describe('LoadingButton', () => {
  describe('Default state', () => {
    /**
     * Renders children when not loading.
     */
    it('should render children when not loading', () => {
      render(<LoadingButton>Save</LoadingButton>);

      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    });

    /**
     * The button should be enabled by default.
     */
    it('should be enabled by default', () => {
      render(<LoadingButton>Save</LoadingButton>);

      expect(screen.getByRole('button')).toBeEnabled();
    });

    /**
     * Should not render the Loader2 spinner when not loading.
     */
    it('should not render a spinner when not loading', () => {
      render(<LoadingButton>Save</LoadingButton>);

      expect(screen.queryByRole('button')?.querySelector('.animate-spin')).toBeNull();
    });
  });

  describe('Loading state', () => {
    /**
     * Renders a spinner icon when loading is true.
     */
    it('should render a spinner when loading', () => {
      render(<LoadingButton loading>Save</LoadingButton>);

      const button = screen.getByRole('button');
      expect(button.querySelector('.animate-spin')).toBeInTheDocument();
    });

    /**
     * Disables the button while loading.
     */
    it('should be disabled when loading', () => {
      render(<LoadingButton loading>Save</LoadingButton>);

      expect(screen.getByRole('button')).toBeDisabled();
    });

    /**
     * Displays loadingText when provided and loading is true.
     */
    it('should show loadingText when loading and loadingText is provided', () => {
      render(
        <LoadingButton loading loadingText="Saving...">
          Save
        </LoadingButton>
      );

      expect(screen.getByRole('button')).toHaveTextContent('Saving...');
      expect(screen.getByRole('button')).not.toHaveTextContent(/^Save$/);
    });

    /**
     * Hides visible action content when loading and no loadingText is set.
     */
    it('should hide visible children when loading and no loadingText is provided', () => {
      render(<LoadingButton loading>Save</LoadingButton>);

      expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
      expect(screen.queryByText('Save')).not.toBeInTheDocument();
    });

    /**
     * Replaces icon-bearing content with the loading spinner when loading.
     */
    it('should not keep the original action icon visible while loading', () => {
      render(
        <LoadingButton loading>
          <Save className="size-4" />
          Save
        </LoadingButton>
      );

      const button = screen.getByRole('button');

      expect(button.querySelectorAll('svg')).toHaveLength(1);
      expect(button.querySelector('.animate-spin')).toBeInTheDocument();
      expect(screen.queryByText('Save')).not.toBeInTheDocument();
    });
  });

  describe('Disabled state', () => {
    /**
     * Respects the disabled prop when not loading.
     */
    it('should be disabled when disabled prop is true', () => {
      render(<LoadingButton disabled>Save</LoadingButton>);

      expect(screen.getByRole('button')).toBeDisabled();
    });

    /**
     * Remains disabled when both loading and disabled are true.
     */
    it('should be disabled when both loading and disabled are true', () => {
      render(
        <LoadingButton loading disabled>
          Save
        </LoadingButton>
      );

      expect(screen.getByRole('button')).toBeDisabled();
    });
  });

  describe('Click handling', () => {
    /**
     * Fires onClick when the button is clicked and not loading.
     */
    it('should call onClick when clicked', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();

      render(<LoadingButton onClick={handleClick}>Save</LoadingButton>);

      await user.click(screen.getByRole('button'));

      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    /**
     * Does not fire onClick when the button is loading (disabled).
     */
    it('should not call onClick when loading', async () => {
      const user = userEvent.setup();
      const handleClick = vi.fn();

      render(
        <LoadingButton loading onClick={handleClick}>
          Save
        </LoadingButton>
      );

      await user.click(screen.getByRole('button'));

      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe('Prop forwarding', () => {
    /**
     * Forwards standard button props like type to the underlying Button.
     */
    it('should forward the type prop', () => {
      render(<LoadingButton type="submit">Save</LoadingButton>);

      expect(screen.getByRole('button')).toHaveAttribute('type', 'submit');
    });

    /**
     * Forwards the variant prop to the underlying Button via data-variant.
     */
    it('should forward the variant prop', () => {
      render(<LoadingButton variant="destructive">Delete</LoadingButton>);

      expect(screen.getByRole('button')).toHaveAttribute('data-variant', 'destructive');
    });

    /**
     * Forwards the size prop to the underlying Button via data-size.
     */
    it('should forward the size prop', () => {
      render(<LoadingButton size="sm">Save</LoadingButton>);

      expect(screen.getByRole('button')).toHaveAttribute('data-size', 'sm');
    });
  });
});
